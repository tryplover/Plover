//! Hosts manager — temp files only. Also asserts the real system hosts file
//! is byte-identical before and after the suite.

use plover_windows::blocker::Enforcer;
use plover_windows::hosts::*;
use plover_windows::state::FocusSyncState;
use std::path::PathBuf;

fn tmp(name: &str, content: &str) -> PathBuf {
    let dir = std::env::temp_dir().join(format!("plover-hosts-test-{}-{name}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    std::fs::create_dir_all(&dir).unwrap();
    let p = dir.join("hosts");
    std::fs::write(&p, content).unwrap();
    p
}

fn d(v: &[&str]) -> Vec<String> {
    v.iter().map(|s| s.to_string()).collect()
}

const ORIGINAL: &str = "# Copyright (c) 1993-2009 Microsoft Corp.\r\n#\r\n127.0.0.1 localhost\r\n192.168.1.10 nas.local\r\n";

#[test]
fn add_update_remove_is_idempotent_and_preserves_entries() {
    let sys_before = std::fs::read(system_hosts_path()).ok();
    let p = tmp("crud", ORIGINAL);
    let m = HostsManager::new(&p, false);

    assert_eq!(m.apply(&d(&["youtube.com", "yt"])), HostsOutcome::Applied(1), "dedup via normalize");
    let text = std::fs::read_to_string(&p).unwrap();
    assert!(text.starts_with(ORIGINAL), "user entries untouched");
    assert!(text.contains("0.0.0.0 youtube.com\r\n0.0.0.0 www.youtube.com\r\n"));
    assert_eq!(text.matches(BEGIN_MARKER).count(), 1);
    assert!(m.backup_path().exists(), "one-time backup written");
    assert_eq!(std::fs::read_to_string(m.backup_path()).unwrap(), ORIGINAL);

    // Idempotent.
    assert_eq!(m.apply(&d(&["youtube.com"])), HostsOutcome::Unchanged);
    assert_eq!(std::fs::read_to_string(&p).unwrap(), text);

    // Update replaces the block in place.
    assert_eq!(m.apply(&d(&["reddit.com", "x.com"])), HostsOutcome::Applied(2));
    let text2 = std::fs::read_to_string(&p).unwrap();
    assert!(!text2.contains("youtube.com"));
    assert!(text2.contains("0.0.0.0 www.reddit.com"));
    assert_eq!(text2.matches(BEGIN_MARKER).count(), 1);
    assert_eq!(m.managed_domains(), d(&["reddit.com", "x.com"]));

    // Remove restores the original byte-for-byte.
    assert_eq!(m.clear(), HostsOutcome::Cleared);
    assert_eq!(std::fs::read_to_string(&p).unwrap(), ORIGINAL);
    assert_eq!(m.clear(), HostsOutcome::Unchanged);
    // Empty list == clear.
    m.apply(&d(&["x.com"]));
    assert_eq!(m.apply(&[]), HostsOutcome::Cleared);
    assert_eq!(std::fs::read_to_string(&p).unwrap(), ORIGINAL);

    assert_eq!(std::fs::read(system_hosts_path()).ok(), sys_before, "system hosts untouched");
}

#[test]
fn lf_files_and_missing_trailing_newline() {
    let p = tmp("lf", "127.0.0.1 localhost\n::1 localhost\n");
    let m = HostsManager::new(&p, false);
    m.apply(&d(&["tiktok.com"]));
    let t = std::fs::read_to_string(&p).unwrap();
    assert!(!t.contains('\r'), "keeps LF style");
    m.clear();
    assert_eq!(std::fs::read_to_string(&p).unwrap(), "127.0.0.1 localhost\n::1 localhost\n");

    let p2 = tmp("nonl", "127.0.0.1 localhost");
    let m2 = HostsManager::new(&p2, false);
    m2.apply(&d(&["x.com"]));
    assert!(std::fs::read_to_string(&p2).unwrap().contains("127.0.0.1 localhost\r\n"));
    m2.clear();
    assert_eq!(std::fs::read_to_string(&p2).unwrap().trim_end(), "127.0.0.1 localhost");
}

#[test]
fn rejects_injection_and_junk_domains() {
    let p = tmp("inject", ORIGINAL);
    let m = HostsManager::new(&p, false);
    m.apply(&d(&["evil.com\r\n1.2.3.4 bank.com", "reddit.com", "not a domain"]));
    let t = std::fs::read_to_string(&p).unwrap();
    assert!(!t.contains("bank.com"));
    assert!(t.contains("0.0.0.0 reddit.com"));
    m.clear();
}

#[test]
fn guard_clears_on_drop_even_when_panicking() {
    let p = tmp("guard", ORIGINAL);
    let m = HostsManager::new(&p, false);
    let r = std::panic::catch_unwind(|| {
        let (_out, _g) = m.apply_guarded(&d(&["youtube.com"]));
        assert!(m.has_block());
        panic!("simulated crash while focus is on");
    });
    assert!(r.is_err());
    assert_eq!(std::fs::read_to_string(&p).unwrap(), ORIGINAL, "Drop cleaned up during unwind");
}

#[test]
fn stale_block_from_a_crashed_run_is_removed_by_strip_and_emergency_clear() {
    let crashed = format!("{ORIGINAL}\r\n{BEGIN_MARKER}\r\n0.0.0.0 youtube.com\r\n{END_MARKER}\r\n");
    let p = tmp("stale", &crashed);
    let _m = HostsManager::new(&p, false); // registers path for emergency cleanup
    emergency_clear_all();
    assert_eq!(std::fs::read_to_string(&p).unwrap(), ORIGINAL);

    // Truncated block (crash mid-write of an older version): drop to EOF.
    let truncated = format!("{ORIGINAL}{BEGIN_MARKER}\r\n0.0.0.0 x.com\r\n");
    assert_eq!(strip_block(&truncated), ORIGINAL);
}

#[test]
fn enforcer_tracks_focus_and_cleans_up_on_drop() {
    let p = tmp("enforcer", ORIGINAL);
    let now = 1_765_000_000_000;
    let mut st = FocusSyncState::initial(now);
    {
        let mut e = Enforcer::new(Some(HostsManager::new(&p, false)), false);
        assert!(!e.reconcile(&st, now).armed);
        assert_eq!(std::fs::read_to_string(&p).unwrap(), ORIGINAL);
        st.focus_active = true;
        st.ends_at = Some(now + 60_000);
        let status = e.reconcile(&st, now);
        assert!(status.armed);
        assert_eq!(status.hosts, "blocking 6 domains");
        assert!(HostsManager::new(&p, false).has_block());
        assert_eq!(e.capability(), "win32-shield+hosts");
        // Timer runs out locally -> block removed even if the hub is silent.
        let status = e.reconcile(&st, now + 60_000);
        assert!(!status.armed);
        assert_eq!(std::fs::read_to_string(&p).unwrap(), ORIGINAL);
        e.reconcile(&st, now); // re-arm, then drop while active
        assert!(HostsManager::new(&p, false).has_block());
    }
    assert_eq!(std::fs::read_to_string(&p).unwrap(), ORIGINAL, "Enforcer Drop removed the block");
}

#[test]
fn not_elevated_is_reported_as_skipped() {
    // A read-only file stands in for the admin-only system hosts file.
    let p = tmp("readonly", ORIGINAL);
    let dir = p.parent().unwrap().to_path_buf();
    let ro = dir.join("ro-dir");
    std::fs::create_dir_all(&ro).unwrap();
    let rp = ro.join("hosts");
    std::fs::write(&rp, ORIGINAL).unwrap();
    let mut perms = std::fs::metadata(&rp).unwrap().permissions();
    perms.set_readonly(true);
    std::fs::set_permissions(&rp, perms.clone()).unwrap();
    let m = HostsManager::new(&rp, false);
    let out = m.apply(&d(&["youtube.com"]));
    #[allow(clippy::permissions_set_readonly_false)]
    perms.set_readonly(false);
    std::fs::set_permissions(&rp, perms).unwrap();
    assert_eq!(out, HostsOutcome::SkippedNotElevated);
    assert_eq!(std::fs::read_to_string(&rp).unwrap(), ORIGINAL);
}
