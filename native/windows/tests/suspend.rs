//! NtSuspendProcess / NtResumeProcess RAII guard on a real, harmless child.
//! The child is `ping -n 60 127.0.0.1` writing one line a second to a file;
//! while suspended the file must stop growing, after resume it must grow.

use plover_windows::suspend::*;
use std::process::{Command, Stdio};
use std::time::{Duration, Instant};

fn spawn_pinger(tag: &str) -> (std::process::Child, std::path::PathBuf) {
    let out = std::env::temp_dir().join(format!("plover-suspend-{}-{tag}.txt", std::process::id()));
    let f = std::fs::File::create(&out).unwrap();
    let child = Command::new("ping")
        .args(["-n", "60", "127.0.0.1"])
        .stdout(Stdio::from(f))
        .stderr(Stdio::null())
        .spawn()
        .expect("spawn ping");
    (child, out)
}

fn len(p: &std::path::Path) -> u64 {
    std::fs::metadata(p).map(|m| m.len()).unwrap_or(0)
}

fn wait_growth(p: &std::path::Path, from: u64, within: Duration) -> bool {
    let start = Instant::now();
    while start.elapsed() < within {
        if len(p) > from {
            return true;
        }
        std::thread::sleep(Duration::from_millis(100));
    }
    false
}

#[test]
fn suspend_freezes_and_guard_drop_resumes_then_child_terminates() {
    let journal = std::env::temp_dir().join(format!("plover-suspend-journal-{}.json", std::process::id()));
    std::env::set_var("PLOVER_SUSPEND_JOURNAL", &journal);

    let (mut child, out) = spawn_pinger("raii");
    let pid = child.id();
    assert!(wait_growth(&out, 0, Duration::from_secs(5)), "ping is producing output");

    {
        let mut guard = SuspendGuard::new();
        guard.suspend(pid).expect("NtSuspendProcess");
        guard.suspend(pid).expect("second suspend is a no-op");
        assert!(guard.is_suspended(pid));
        assert_eq!(guard.count(), 1);
        assert!(journal.exists(), "pid journaled for crash recovery");

        std::thread::sleep(Duration::from_millis(300)); // let in-flight writes land
        let frozen_at = len(&out);
        std::thread::sleep(Duration::from_millis(2500));
        assert_eq!(len(&out), frozen_at, "no output while suspended");
        assert!(child.try_wait().unwrap().is_none(), "still alive, just frozen");
    } // <- Drop resumes

    assert!(!journal.exists(), "journal cleared after resume");
    let resumed_at = len(&out);
    assert!(wait_growth(&out, resumed_at, Duration::from_secs(4)), "output resumes after guard drop");

    child.kill().unwrap();
    let status = child.wait().unwrap();
    assert!(!status.success() || status.code().is_some(), "child terminated cleanly");
    let _ = std::fs::remove_file(&out);

    // Explicit resume + emergency path + journal recovery, same test (shared env).
    let (mut c2, out2) = spawn_pinger("emergency");
    let pid2 = c2.id();
    assert!(wait_growth(&out2, 0, Duration::from_secs(5)));
    let mut g2 = SuspendGuard::new();
    g2.suspend(pid2).unwrap();
    std::thread::sleep(Duration::from_millis(300));
    // Simulate Ctrl-C / panic handler: the global registry resumes it even
    // though the guard is still alive (and leaked below).
    assert_eq!(emergency_resume_all(), 1);
    let at = len(&out2);
    assert!(wait_growth(&out2, at, Duration::from_secs(4)), "emergency resume worked");
    std::mem::forget(g2); // a leaked guard must not leave anything frozen

    // Hard-kill recovery: a journal left by a dead run is replayed.
    let mut g3 = SuspendGuard::new();
    g3.suspend(pid2).unwrap();
    std::thread::sleep(Duration::from_millis(300));
    let frozen = len(&out2);
    std::mem::forget(g3); // pretend the process died without running Drop
    std::thread::sleep(Duration::from_millis(1500));
    assert_eq!(len(&out2), frozen);
    assert!(recover_journal() >= 1);
    assert!(wait_growth(&out2, frozen, Duration::from_secs(4)), "journal recovery resumed it");
    let _ = emergency_resume_all(); // clear registry entry left by forgotten g3

    c2.kill().unwrap();
    c2.wait().unwrap();
    let _ = std::fs::remove_file(&out2);
    std::env::remove_var("PLOVER_SUSPEND_JOURNAL");
}

#[test]
fn refuses_self_and_system_pids() {
    let mut g = SuspendGuard::new();
    assert!(g.suspend(std::process::id()).is_err());
    assert!(g.suspend(4).is_err());
    assert!(g.suspend(0).is_err());
    assert_eq!(g.count(), 0);
}
