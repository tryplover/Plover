//! Blocking decision engine.

use plover_windows::blocker::*;
use plover_windows::context::{domains_in_text, host_from_address};
use plover_windows::state::{BlockingMode, FocusSyncState};

const NOW: u64 = 1_765_000_000_000;

fn focus(mode: BlockingMode) -> FocusSyncState {
    let mut s = FocusSyncState::initial(NOW);
    s.focus_active = true;
    s.blocking_mode = mode;
    s.started_at = Some(NOW - 60_000);
    s.ends_at = Some(NOW + 25 * 60_000);
    s
}

fn t(path: &str, title: &str, host: Option<&str>) -> Target {
    Target::new(path, title, host)
}

const CHROME: &str = r"C:\Program Files\Google\Chrome\Application\chrome.exe";
const CODE: &str = r"C:\Users\jeff\AppData\Local\Programs\Microsoft VS Code\Code.exe";

#[test]
fn nothing_blocked_when_focus_off_or_expired() {
    let mut s = focus(BlockingMode::All);
    s.focus_active = false;
    assert_eq!(decide(&s, &t(CHROME, "YouTube", None), NOW), Verdict::Allow("focus off"));
    let mut s = focus(BlockingMode::All);
    s.ends_at = Some(NOW - 1);
    assert!(!decide(&s, &t(CHROME, "YouTube", None), NOW).is_block(), "timer ran out");
}

#[test]
fn all_mode_blocks_everything_not_allowlisted() {
    let s = focus(BlockingMode::All);
    assert!(decide(&s, &t(CHROME, "New Tab - Google Chrome", Some("google.com")), NOW).is_block());
    assert!(decide(&s, &t(r"C:\Program Files\Spotify\Spotify.exe", "Spotify", None), NOW).is_block());
    match decide(&s, &t(r"C:\Games\steam.exe", "Steam", None), NOW) {
        Verdict::Block(BlockReason::NotAllowlisted(app)) => assert_eq!(app, "steam.exe"),
        v => panic!("unexpected {v:?}"),
    }
}

#[test]
fn all_mode_allowlist_is_case_insensitive_by_name_path_or_alias() {
    let mut s = focus(BlockingMode::All);
    assert!(!decide(&s, &t(CODE, "main.rs - plover", None), NOW).is_block(), "Code.exe vs code.exe");
    assert!(!decide(&s, &t(r"C:\Program Files\WindowsApps\WindowsTerminal.exe", "pwsh", None), NOW).is_block());
    s.allowlisted_apps = vec!["NOTEPAD".into(), r"C:\Tools\Focus\obsidian.exe".into(), "com.microsoft.VSCode".into()];
    assert!(!decide(&s, &t(r"C:\Windows\System32\notepad.exe", "x", None), NOW).is_block(), "bare name w/o .exe");
    assert!(!decide(&s, &t(r"c:\tools\focus\Obsidian.exe", "vault", None), NOW).is_block(), "full path");
    assert!(decide(&s, &t(r"D:\other\obsidian.exe", "vault", None), NOW).is_block(), "path must match");
    assert!(!decide(&s, &t(CODE, "x", None), NOW).is_block(), "macOS bundle id alias");
}

#[test]
fn system_and_own_processes_are_always_exempt() {
    let s = focus(BlockingMode::All);
    for exe in [
        r"C:\Windows\explorer.exe",
        r"C:\Windows\System32\dwm.exe",
        r"C:\Windows\SystemApps\ShellExperienceHost_cw5n1h2txyewy\ShellExperienceHost.exe",
        r"C:\Windows\SystemApps\MicrosoftWindows.Client.CBS_cw5n1h2txyewy\SearchHost.exe",
        r"C:\Windows\SystemApps\Microsoft.LockApp_cw5n1h2txyewy\LockApp.exe",
        r"C:\Windows\System32\Taskmgr.exe",
        r"C:\Users\jeff\projects\Plover\native\windows\target\release\plover-windows.exe",
    ] {
        assert_eq!(decide(&s, &t(exe, "", None), NOW), Verdict::Allow("system process"), "{exe}");
    }
    // An empty allowlist still leaves the shell usable.
    let mut s2 = s.clone();
    s2.allowlisted_apps.clear();
    assert!(!decide(&s2, &t(r"C:\Windows\explorer.exe", "", None), NOW).is_block());
    assert_eq!(decide(&s, &Target::default(), NOW), Verdict::Allow("no foreground app"));
}

#[test]
fn blocklist_mode_blocks_domains_from_url_title_and_app_name() {
    let s = focus(BlockingMode::Blocklist);
    // URL from UI Automation.
    assert_eq!(
        decide(&s, &t(CHROME, "Funny cats", Some("m.youtube.com")), NOW),
        Verdict::Block(BlockReason::Domain("youtube.com".into()))
    );
    // No URL: brand word in the browser tab title.
    assert!(decide(&s, &t(r"C:\Program Files\Mozilla Firefox\firefox.exe", "r/rust - Reddit — Mozilla Firefox", None), NOW).is_block());
    // Explicit domain in any title.
    assert!(decide(&s, &t(r"C:\x\someapp.exe", "Open instagram.com/explore", None), NOW).is_block());
    // Native app named after the site.
    assert!(decide(&s, &t(r"C:\Users\j\AppData\Local\TikTok\TikTok.exe", "TikTok", None), NOW).is_block());
    // Everything else is allowed in blocklist mode.
    assert!(!decide(&s, &t(CHROME, "Rust docs", Some("doc.rust-lang.org")), NOW).is_block());
    assert!(!decide(&s, &t(r"C:\Program Files\Spotify\Spotify.exe", "Spotify", None), NOW).is_block());
    // A browser whose URL is known isn't judged by title words.
    assert!(!decide(&s, &t(CHROME, "How YouTube ranks videos - Google Docs", Some("docs.google.com")), NOW).is_block());
    // Lookalike domains don't match.
    assert!(!decide(&s, &t(CHROME, "x", Some("notyoutube.com")), NOW).is_block());
}

#[test]
fn blocked_domains_win_even_for_allowlisted_apps_in_all_mode() {
    let mut s = focus(BlockingMode::All);
    s.allowlisted_apps.push("chrome.exe".into());
    assert!(!decide(&s, &t(CHROME, "Docs", Some("docs.rs")), NOW).is_block());
    assert!(decide(&s, &t(CHROME, "Home", Some("x.com")), NOW).is_block());
}

#[test]
fn peeks_open_a_domain_until_they_expire() {
    let mut s = focus(BlockingMode::Blocklist);
    s.peeks.insert("youtube.com".into(), NOW + 60_000);
    let yt = t(CHROME, "video", Some("www.youtube.com"));
    assert_eq!(decide(&s, &yt, NOW), Verdict::Allow("peek"));
    assert!(decide(&s, &yt, NOW + 60_000).is_block(), "peek expired");
    assert!(decide(&s, &t(CHROME, "r", Some("reddit.com")), NOW).is_block(), "other domains still blocked");
    // In all mode a peek also lets a non-allowlisted browser show that site.
    let mut a = focus(BlockingMode::All);
    a.peeks.insert("github.com".into(), NOW + 1000);
    assert_eq!(decide(&a, &t(CHROME, "repo", Some("github.com")), NOW), Verdict::Allow("peek"));
    assert!(decide(&a, &t(CHROME, "repo", Some("gitlab.com")), NOW).is_block());
}

#[test]
fn hosts_domains_follow_focus_and_peeks() {
    let mut s = focus(BlockingMode::All);
    s.peeks.insert("reddit.com".into(), NOW + 1000);
    let d = hosts_domains(&s, NOW);
    assert!(d.contains(&"youtube.com".to_string()));
    assert!(!d.contains(&"reddit.com".to_string()));
    s.focus_active = false;
    assert!(hosts_domains(&s, NOW).is_empty());
}

#[test]
fn title_and_address_parsing() {
    assert_eq!(domains_in_text("Watch - YouTube — youtube.com/watch?v=1 | Brave"), vec!["youtube.com"]);
    assert_eq!(domains_in_text("(3) Home / X"), Vec::<String>::new());
    assert_eq!(domains_in_text("news.ycombinator.com: Hacker News"), vec!["news.ycombinator.com"]);
    assert_eq!(host_from_address("youtube.com/watch?v=abc").as_deref(), Some("youtube.com"));
    assert_eq!(host_from_address("https://www.reddit.com/r/rust").as_deref(), Some("reddit.com"));
    assert_eq!(host_from_address("how to focus"), None, "search text isn't a host");
    assert_eq!(host_from_address("localhost"), None);
}
