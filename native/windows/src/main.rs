//! plover-windows — native Windows 11 Plover prototype.
//!
//! Default: GUI daemon (tray + floating buddy + shield + enforcement).
//! See `--help` and README.md.

use plover_windows::app::{self, AppConfig};
use plover_windows::blocker::{decide, Target};
use plover_windows::hosts::{self, HostsManager, HostsOutcome};
use plover_windows::state::{now_ms, FocusSyncState};
use plover_windows::sync::{patches, SyncClient, SyncWorker};
use plover_windows::{context, drops, handoff, safety, suspend};
use std::path::PathBuf;
use std::time::Duration;

const HELP: &str = "plover-windows — Plover focus mode for Windows 11

USAGE:
  plover-windows [OPTIONS]                  run the daemon (tray, buddy, shield, blocking)

OPTIONS:
  --hub <url>              Focus Sync Hub (default $PLOVER_SYNC_HUB or http://100.97.174.73:47821)
                           Token: $PLOVER_SYNC_TOKEN
  --device-id <id>         device id (default windows-<computername>)
  --focus-all <minutes>    start a Block-ALL focus on every device, then run the daemon
  --task <title>           task title for --focus-all / tray starts
  --end-focus              end focus on every device and exit
  --unblock                emergency local cleanup: remove hosts block, resume suspended apps, exit
  --probe-context          print the foreground screen context as JSON (repeat with --count N)
  --capture <out.bmp>      grab a downscaled screen frame (GDI) and exit
  --infer-endpoint <url>   with --capture: POST the frame to /api/infer-screen
  --render-preview <dir>   render shield, buddy pill and buddy states to PNG and exit
  --self-test              run built-in checks (engine, hosts, suspend, hub) and exit
  --headless               no windows; enforcement + sync only (works in Session 0)
  --suspend-blocked        also freeze blocked apps (NtSuspendProcess); always resumed on exit
  --no-hosts               disable the hosts-file layer
  --hosts-file <path>      manage this hosts file instead of the system one (testing)
  --no-flush-dns           don't run ipconfig /flushdns after hosts edits
  --status-file <path>     write live enforcement status JSON here
  --run-for <seconds>      exit cleanly after N seconds (testing)

PLOVER CONTINUITY:
  --no-clipboard-sync      turn off Universal Clipboard (on by default)
  --auto-open-handoff      open incoming handoff links in the browser automatically
  --drops-dir <dir>        save incoming Plover Drop files here
                           (default %USERPROFILE%\\Downloads\\Plover Drop)
  --send-file <path>       upload a file to your other devices and exit (repeatable)
  --send-clip <text>       put text on every device's clipboard and exit
  --handoff <url>          hand an http(s) link to your other devices and exit
  --title <text>           title for --handoff
  --target <device-id>     only send --send-file / --handoff to this device
  -h, --help               this help
";

struct Args {
    hub: Option<String>,
    device_id: Option<String>,
    focus_all: Option<u64>,
    task: Option<String>,
    end_focus: bool,
    unblock: bool,
    probe: bool,
    count: u32,
    capture: Option<PathBuf>,
    infer: Option<String>,
    self_test: bool,
    preview: Option<PathBuf>,
    headless: bool,
    suspend: bool,
    no_hosts: bool,
    hosts_file: Option<PathBuf>,
    flush_dns: bool,
    status_file: Option<PathBuf>,
    run_for: Option<u64>,
    clipboard_sync: bool,
    auto_open_handoff: bool,
    drops_dir: Option<PathBuf>,
    send_files: Vec<PathBuf>,
    send_clip: Option<String>,
    handoff: Option<String>,
    title: Option<String>,
    target: Option<String>,
}

fn parse() -> Result<Args, String> {
    let mut a = Args {
        hub: None,
        device_id: None,
        focus_all: None,
        task: None,
        end_focus: false,
        unblock: false,
        probe: false,
        count: 1,
        capture: None,
        infer: None,
        self_test: false,
        preview: None,
        headless: false,
        suspend: false,
        no_hosts: false,
        hosts_file: None,
        flush_dns: true,
        status_file: None,
        run_for: None,
        clipboard_sync: true,
        auto_open_handoff: false,
        drops_dir: None,
        send_files: Vec::new(),
        send_clip: None,
        handoff: None,
        title: None,
        target: None,
    };
    let mut it = std::env::args().skip(1);
    while let Some(arg) = it.next() {
        let mut val = |name: &str| it.next().ok_or_else(|| format!("{name} needs a value"));
        match arg.as_str() {
            "--hub" => a.hub = Some(val("--hub")?),
            "--device-id" => a.device_id = Some(val("--device-id")?),
            "--focus-all" => a.focus_all = Some(val("--focus-all")?.parse().map_err(|_| "--focus-all <minutes>")?),
            "--task" => a.task = Some(val("--task")?),
            "--end-focus" => a.end_focus = true,
            "--unblock" => a.unblock = true,
            "--probe-context" => a.probe = true,
            "--count" => a.count = val("--count")?.parse().map_err(|_| "--count <n>")?,
            "--capture" => a.capture = Some(val("--capture")?.into()),
            "--infer-endpoint" => a.infer = Some(val("--infer-endpoint")?),
            "--self-test" => a.self_test = true,
            "--render-preview" => a.preview = Some(val("--render-preview")?.into()),
            "--headless" => a.headless = true,
            "--suspend-blocked" => a.suspend = true,
            "--no-hosts" => a.no_hosts = true,
            "--hosts-file" => a.hosts_file = Some(val("--hosts-file")?.into()),
            "--no-flush-dns" => a.flush_dns = false,
            "--status-file" => a.status_file = Some(val("--status-file")?.into()),
            "--run-for" => a.run_for = Some(val("--run-for")?.parse().map_err(|_| "--run-for <seconds>")?),
            "--no-clipboard-sync" => a.clipboard_sync = false,
            "--auto-open-handoff" => a.auto_open_handoff = true,
            "--drops-dir" => a.drops_dir = Some(val("--drops-dir")?.into()),
            "--send-file" => a.send_files.push(val("--send-file")?.into()),
            "--send-clip" => a.send_clip = Some(val("--send-clip")?),
            "--handoff" => a.handoff = Some(val("--handoff")?),
            "--title" => a.title = Some(val("--title")?),
            "--target" => a.target = Some(val("--target")?),
            "-h" | "--help" => {
                print!("{HELP}");
                std::process::exit(0);
            }
            other => return Err(format!("unknown argument: {other}")),
        }
    }
    Ok(a)
}

fn computer_name() -> String {
    std::env::var("COMPUTERNAME").unwrap_or_else(|_| "windows-pc".into())
}

fn main() {
    let args = match parse() {
        Ok(a) => a,
        Err(e) => {
            eprintln!("error: {e}\n\n{HELP}");
            std::process::exit(2);
        }
    };
    safety::install();
    let client = SyncClient::from_env(args.hub.as_deref());
    let device_id = args.device_id.clone().unwrap_or_else(|| format!("windows-{}", computer_name().to_lowercase()));

    if args.unblock {
        std::process::exit(unblock(&args));
    }
    if args.probe {
        std::process::exit(probe(args.count));
    }
    if let Some(out) = &args.capture {
        std::process::exit(capture(out, args.infer.as_deref(), &device_id));
    }
    if let Some(dir) = &args.preview {
        match plover_windows::preview::render_all(dir) {
            Ok(files) => {
                for f in files {
                    println!("{f}");
                }
                std::process::exit(0);
            }
            Err(e) => {
                eprintln!("render-preview failed: {e}");
                std::process::exit(1);
            }
        }
    }
    if args.self_test {
        std::process::exit(self_test(&client));
    }
    let device_name = format!("{} (Windows)", computer_name());
    if !args.send_files.is_empty() || args.send_clip.is_some() || args.handoff.is_some() {
        std::process::exit(continuity_cli(&args, &client, &device_id, &device_name));
    }
    if args.end_focus {
        let w = SyncWorker::new(client.clone(), device_id.clone(), || {});
        let ok = w.patch_blocking(patches::end_focus(&format!("windows:{device_id}")));
        println!("{}", if ok { "focus ended on all devices" } else { "hub unreachable; nothing to end locally" });
        std::process::exit(if ok { 0 } else { 1 });
    }

    let hosts_path = if args.no_hosts { None } else { Some(args.hosts_file.clone().unwrap_or_else(hosts::system_hosts_path)) };
    let code = app::run(AppConfig {
        client,
        device_name,
        device_id,
        hosts_path,
        flush_dns: args.flush_dns && args.hosts_file.is_none(),
        suspend_blocked: args.suspend,
        headless: args.headless,
        status_file: args.status_file,
        focus_all_minutes: args.focus_all,
        task: args.task,
        run_for: args.run_for.map(Duration::from_secs),
        clipboard_sync: args.clipboard_sync,
        auto_open_handoff: args.auto_open_handoff,
        drops_dir: args.drops_dir.unwrap_or_else(drops::default_drops_dir),
    });
    std::process::exit(code);
}

/// `--send-file` / `--send-clip` / `--handoff`: one-shot, prints JSON results.
fn continuity_cli(args: &Args, client: &SyncClient, device_id: &str, device_name: &str) -> i32 {
    let mut fails = 0;
    let target = args.target.as_deref();
    for path in &args.send_files {
        match client.upload_file(path, device_id, device_name, target) {
            Ok(d) => println!("{}", serde_json::json!({ "sent": path.display().to_string(), "drop": d })),
            Err(e) => {
                eprintln!("send-file {}: {e}", path.display());
                fails += 1;
            }
        }
    }
    if let Some(text) = &args.send_clip {
        match client.push_clipboard(text, device_id, device_name) {
            Ok(c) => println!("{}", serde_json::json!({ "clipboard": c })),
            Err(e) => {
                eprintln!("send-clip: {e}");
                fails += 1;
            }
        }
    }
    if let Some(raw) = &args.handoff {
        match handoff::validate_url(raw) {
            Ok(url) => match client.push_handoff(&url, args.title.as_deref(), device_id, device_name, target) {
                Ok(h) => println!("{}", serde_json::json!({ "handoff": h })),
                Err(e) => {
                    eprintln!("handoff: {e}");
                    fails += 1;
                }
            },
            Err(e) => {
                eprintln!("handoff: {e}");
                fails += 1;
            }
        }
    }
    if fails == 0 {
        0
    } else {
        1
    }
}

fn unblock(args: &Args) -> i32 {
    let resumed = suspend::recover_journal() + suspend::emergency_resume_all();
    let path = args.hosts_file.clone().unwrap_or_else(hosts::system_hosts_path);
    let mgr = HostsManager::new(&path, args.hosts_file.is_none());
    let res = mgr.clear();
    println!("resumed {resumed} suspended process(es)");
    match res {
        HostsOutcome::Cleared => println!("removed Plover block from {}", path.display()),
        HostsOutcome::Unchanged => println!("no Plover block in {}", path.display()),
        HostsOutcome::SkippedNotElevated => {
            println!("hosts block present but needs an elevated prompt to remove: {}", path.display());
            return 1;
        }
        other => {
            println!("hosts: {other:?}");
            return 1;
        }
    }
    0
}

fn probe(count: u32) -> i32 {
    for i in 0..count.max(1) {
        match context::probe_once() {
            Some(l) => {
                let v = serde_json::json!({
                    "hwnd": format!("0x{:X}", l.hwnd),
                    "pid": l.target.as_ref().map(|t| t.pid),
                    "exePath": l.target.as_ref().map(|t| t.exe_path.clone()),
                    "screenContext": l.context,
                });
                println!("{}", serde_json::to_string(&v).unwrap());
            }
            None => println!(
                "{{\"error\":\"no foreground window (non-interactive session such as Session 0 / SSH has no desktop)\"}}"
            ),
        }
        if i + 1 < count {
            std::thread::sleep(Duration::from_secs(1));
        }
    }
    0
}

fn capture(out: &PathBuf, infer: Option<&str>, device_id: &str) -> i32 {
    match context::capture_screen_bmp(960) {
        Ok(bmp) => {
            if let Err(e) = std::fs::write(out, &bmp) {
                eprintln!("write {}: {e}", out.display());
                return 1;
            }
            println!("captured {} bytes -> {}", bmp.len(), out.display());
            if let Some(ep) = infer {
                let ctx = context::probe_once().and_then(|l| l.context);
                match context::infer_screen(ep, device_id, &bmp, ctx.as_ref()) {
                    Ok(r) => println!("infer-screen: {r}"),
                    Err(e) => {
                        eprintln!("infer-screen failed: {e}");
                        return 1;
                    }
                }
            }
            0
        }
        Err(e) => {
            eprintln!("capture failed: {e}");
            1
        }
    }
}

fn self_test(client: &SyncClient) -> i32 {
    let mut fails = 0;
    let mut check = |name: &str, ok: bool, detail: String| {
        println!("[{}] {name}{}", if ok { "PASS" } else { "FAIL" }, if detail.is_empty() { detail } else { format!(" — {detail}") });
        if !ok {
            fails += 1;
        }
    };

    // Decision engine.
    let now = now_ms();
    let mut st = FocusSyncState::initial(now);
    st.focus_active = true;
    st.ends_at = Some(now + 60_000);
    let chrome = Target::new(r"C:\Program Files\Google\Chrome\Application\chrome.exe", "Cats - YouTube - Google Chrome", None);
    let code = Target::new(r"C:\Users\me\AppData\Local\Programs\Microsoft VS Code\Code.exe", "main.rs", None);
    let explorer = Target::new(r"C:\Windows\explorer.exe", "", None);
    check("all-mode blocks chrome", decide(&st, &chrome, now).is_block(), String::new());
    check("all-mode allows allowlisted Code.exe", !decide(&st, &code, now).is_block(), String::new());
    check("system process exempt", !decide(&st, &explorer, now).is_block(), String::new());

    // Hosts manager on a temp copy, never the real file.
    let tmp = std::env::temp_dir().join(format!("plover-selftest-hosts-{}", std::process::id()));
    let original = "127.0.0.1 localhost\r\n";
    let _ = std::fs::write(&tmp, original);
    {
        let mgr = HostsManager::new(&tmp, false);
        let (out, _guard) = mgr.apply_guarded(&["youtube.com".into()]);
        check("hosts apply (temp file)", matches!(out, HostsOutcome::Applied(1)), format!("{out:?}"));
    }
    let after = std::fs::read_to_string(&tmp).unwrap_or_default();
    check("hosts guard restores file", after == original, String::new());
    let _ = std::fs::remove_file(&tmp);
    let _ = std::fs::remove_file(tmp.with_file_name(format!("{}.plover-backup", tmp.file_name().unwrap().to_string_lossy())));

    // Suspend/resume a harmless child.
    match std::process::Command::new("ping").args(["-n", "30", "127.0.0.1"]).stdout(std::process::Stdio::null()).spawn() {
        Ok(mut child) => {
            let pid = child.id();
            let ok = {
                let mut g = suspend::SuspendGuard::new();
                let s = g.suspend(pid).is_ok();
                s && g.is_suspended(pid)
            }; // guard dropped -> resumed
            let _ = child.kill();
            let exited = child.wait().is_ok();
            check("suspend + RAII resume of child", ok && exited, format!("pid {pid}"));
        }
        Err(e) => check("suspend + RAII resume of child", false, e.to_string()),
    }

    match client.health() {
        Ok(v) => check("hub reachable", true, format!("{} {v}", client.hub)),
        Err(e) => println!("[SKIP] hub reachable — {} ({e}); offline mode still works", client.hub),
    }
    match context::probe_once() {
        Some(l) => println!("[INFO] foreground: {:?}", l.context.and_then(|c| c.app)),
        None => println!("[INFO] no foreground window (non-interactive session); UI layers need a desktop session"),
    }
    println!("{}", if fails == 0 { "self-test OK" } else { "self-test FAILED" });
    if fails == 0 {
        0
    } else {
        1
    }
}
