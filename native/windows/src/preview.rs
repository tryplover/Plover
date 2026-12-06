//! `--render-preview <dir>`: render the shield, buddy pill and all six buddy
//! states to PNG with the exact paint code the windows use. Lets the UI be
//! checked from a non-interactive session (Session 0 / SSH / CI).

use crate::buddy::{self, BuddyState};
use crate::buddy_window::{paint_pill, PillInfo, PILL_SIZE};
use crate::gfx::*;
use crate::shield_window::{render_preview, ShieldInfo};
use std::path::Path;

pub fn render_all(dir: &Path) -> std::io::Result<Vec<String>> {
    std::fs::create_dir_all(dir)?;
    let mut out = Vec::new();
    let mut save = |bmp: &Bitmap, name: &str| -> std::io::Result<()> {
        let p = dir.join(name);
        if !bmp.save_png(&p) {
            return Err(std::io::Error::other(format!("PNG encode failed: {}", p.display())));
        }
        out.push(p.display().to_string());
        Ok(())
    };

    let info = ShieldInfo {
        blocked_app: "chrome.exe".into(),
        reason: "youtube.com is on your blocklist".into(),
        task: Some("Ship the Windows shield".into()),
        step: Some("Write the e2e test".into()),
        ends_at: Some(crate::state::now_ms() + 23 * 60_000 + 14_000),
    };
    for (confirming, name) in [(false, "shield.png"), (true, "shield-confirm-end.png")] {
        let bmp = Bitmap::new(1280, 800);
        {
            let c = Canvas::from_bitmap(&bmp);
            render_preview(&c, 1.0, 1280.0, 800.0, &info, confirming, false);
        }
        save(&bmp, name)?;
    }

    let k = 2.0;
    let (pw, ph) = ((PILL_SIZE.0 * k) as i32, (PILL_SIZE.1 * k) as i32);
    for (state, l1, l2, name) in [
        (BuddyState::Focus, "Focus 23:14", "Block all", "pill-focus@2x.png"),
        (BuddyState::Nudging, "Focus 23:14", "Block all", "pill-nudging@2x.png"),
        (BuddyState::Idle, "Plover", "Resting · offline", "pill-idle@2x.png"),
    ] {
        let bmp = Bitmap::new(pw + 40, ph + 40);
        {
            let c = Canvas::from_bitmap(&bmp);
            c.clear(0xFF7A8C99); // desktop-ish backdrop to show the alpha edge
            c.translate(20.0, 20.0);
            paint_pill(&c, k, pw as f32, ph as f32, &PillInfo { state, line1: l1.into(), line2: l2.into() }, 0.3);
        }
        save(&bmp, name)?;
    }

    let states = [
        BuddyState::Idle,
        BuddyState::Working,
        BuddyState::Focus,
        BuddyState::Break,
        BuddyState::Nudging,
        BuddyState::Celebrating,
    ];
    let bmp = Bitmap::new(256 * 6, 300);
    {
        let c = Canvas::from_bitmap(&bmp);
        c.clear(CREAM);
        for (i, s) in states.iter().enumerate() {
            buddy::draw(&c, *s, i as f32 * 256.0, 0.0, 280.0, 0.3);
            c.text(s.label(), i as f32 * 256.0, 278.0, 256.0, 22.0, 14.0, true, FOREST, 1);
        }
    }
    save(&bmp, "buddy-states.png")?;
    Ok(out)
}
