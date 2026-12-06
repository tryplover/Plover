//! The Plover buddy (egg-bodied bird), ported shape-for-shape from
//! `extension/src/ui/components/Buddy.tsx` (viewBox 0 0 256 280).
//! Six states, same interface as the extension: idle | working | focus |
//! break | nudging | celebrating.

use crate::gfx::*;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum BuddyState {
    Idle,
    Working,
    Focus,
    Break,
    Nudging,
    Celebrating,
}

impl BuddyState {
    pub fn label(self) -> &'static str {
        match self {
            BuddyState::Idle => "idle",
            BuddyState::Working => "working",
            BuddyState::Focus => "focus",
            BuddyState::Break => "break",
            BuddyState::Nudging => "nudging",
            BuddyState::Celebrating => "celebrating",
        }
    }
}

pub const VIEW_W: f32 = 256.0;
pub const VIEW_H: f32 = 280.0;
const EDGE: u32 = 0x472F4236; // INK at 28% opacity

fn body_path(grow: f32) -> Path {
    // Outline: M128 40 C190 40 230 92 230 150 C230 212 186 246 128 246 C70 246 26 212 26 150 C26 92 66 40 128 40Z
    // `grow` = 0 for the outline, -2.5 for the belly clip.
    let g = grow;
    let mut p = Path::new();
    p.move_to(128.0, 40.0 - g)
        .cubic_to(190.0 + g, 40.0 - g, 230.0 + g, 92.0, 230.0 + g, 150.0)
        .cubic_to(230.0 + g, 212.0, 186.0, 246.0 + g, 128.0, 246.0 + g)
        .cubic_to(70.0, 246.0 + g, 26.0 - g, 212.0, 26.0 - g, 150.0)
        .cubic_to(26.0 - g, 92.0, 66.0, 40.0 - g, 128.0, 40.0 - g)
        .close();
    p
}

/// Draw the buddy so that its 256x280 viewBox fits `size` px tall at (x, y).
/// `t` is seconds, for the idle bob / wave.
pub fn draw(c: &Canvas, state: BuddyState, x: f32, y: f32, size: f32, t: f32) {
    let s = size / VIEW_H;
    let saved = c.save();
    c.translate(x, y);
    c.scale(s, s);

    // Shadow.
    c.fill_ellipse(128.0, 262.0, 70.0, 9.0, with_alpha(SAND, 0.55));

    // Extras.
    match state {
        BuddyState::Idle => {
            let mut z = Path::new();
            z.move_to(196.0, 34.0).line_to(218.0, 34.0).line_to(196.0, 60.0).line_to(218.0, 60.0);
            c.stroke_path(&z, SAGE, 7.0, true);
        }
        BuddyState::Working => {
            let phase = (t * 2.0) as i32 % 3;
            for (i, cx) in [180.0f32, 200.0, 220.0].iter().enumerate() {
                let a = if i as i32 == phase { 1.0 } else { 0.45 + 0.25 * i as f32 / 2.0 };
                c.fill_ellipse(*cx, 30.0, 6.0, 6.0, with_alpha(SAGE, a));
            }
        }
        BuddyState::Celebrating => {
            for (pts, _) in [
                (&[(214.0, 22.0), (219.0, 36.0), (233.0, 41.0), (219.0, 46.0), (214.0, 60.0), (209.0, 46.0), (195.0, 41.0), (209.0, 36.0)][..], 0),
                (&[(40.0, 40.0), (43.0, 48.0), (51.0, 51.0), (43.0, 54.0), (40.0, 62.0), (37.0, 54.0), (29.0, 51.0), (37.0, 48.0)][..], 1),
            ] {
                let mut p = Path::new();
                p.move_to(pts[0].0, pts[0].1);
                for (px, py) in &pts[1..] {
                    p.line_to(*px, *py);
                }
                p.close();
                c.fill_path(&p, AMBER);
            }
        }
        _ => {}
    }

    // Body bob (gentle, only when awake).
    let bob = match state {
        BuddyState::Idle | BuddyState::Break => 0.0,
        BuddyState::Celebrating => -(t * 6.0).sin().abs() * 8.0,
        _ => (t * 2.2).sin() * 1.5,
    };
    let body_state = c.save();
    c.translate(0.0, bob);

    // Feet.
    for fx in [108.0f32, 148.0] {
        c.fill_ellipse(fx, 244.0, 11.0, 6.0, SAND);
        c.stroke_ellipse(fx, 244.0, 11.0, 6.0, EDGE, 3.0);
    }

    // Wings. Rest: `rotate(+/-22)` hanging at the sides. Raised (wave/cheer):
    // lifted above the shoulder with the feather tip pointing up and out.
    let wave = (t * 7.0).sin() * 12.0;
    let cheer = (t * 9.0).sin() * 8.0;
    let (left_up, right_up) = match state {
        BuddyState::Nudging => (None, Some(28.0 + wave)),
        BuddyState::Celebrating => (Some(-28.0 - cheer), Some(28.0 + cheer)),
        _ => (None, None),
    };
    for (rest_cx, rest_ang, raised, up_cx) in [(27.1f32, 22.0f32, left_up, 22.0f32), (228.9, -22.0, right_up, 234.0)] {
        let st = c.save();
        let (cx, cy) = match raised {
            Some(a) => {
                c.rotate_about(a, up_cx, 128.0);
                (up_cx, 128.0)
            }
            None => {
                c.rotate_about(rest_ang, rest_cx, 176.0);
                (rest_cx, 176.0)
            }
        };
        c.fill_ellipse(cx, cy, 15.3, 29.8, SAND);
        c.stroke_ellipse(cx, cy, 15.3, 29.8, EDGE, 3.0);
        c.restore(st);
    }

    // Head/body.
    let body = body_path(0.0);
    c.fill_path(&body, CREAM);
    // Belly: ellipse clipped to the inner egg (the SVG's clipPath).
    let clip = body_path(-2.5);
    c.fill_ellipse_clipped(&clip, 128.0, 232.0, 78.0, 56.0, BELLY);
    c.stroke_path(&body, SAND, 5.0, true);

    // Face.
    let brow_dy = match state {
        BuddyState::Nudging => -6.0,
        BuddyState::Focus | BuddyState::Working => 2.5,
        BuddyState::Celebrating => -4.0,
        _ => 0.0,
    };
    for (a, q, b) in [((80.0f32, 107.5f32), (92.0f32, 102.5f32), (104.0f32, 106.5f32)), ((176.0, 107.5), (164.0, 102.5), (152.0, 106.5))] {
        let mut p = Path::new();
        p.move_to(a.0, a.1 + brow_dy).quad_to(q.0, q.1 + brow_dy, b.0, b.1 + brow_dy);
        c.stroke_path(&p, SAND, 7.0, true);
    }

    // Eyes.
    let (pdx, pdy) = match state {
        BuddyState::Working => (3.0, 3.0),
        BuddyState::Nudging => ((t * 1.3).sin() * 2.0, -1.0),
        _ => (0.0, 0.0),
    };
    for ex in [92.0f32, 164.0] {
        c.fill_ellipse(ex, 132.0, 21.0, 24.5, WHITE);
        c.stroke_ellipse(ex, 132.0, 21.0, 24.5, SAND, 2.5);
        c.fill_ellipse(ex + pdx, 133.0 + pdy, 9.5, 9.5, FOREST);
        c.fill_ellipse(ex + 3.325 + pdx, 129.675 + pdy, 2.9, 2.9, WHITE);
    }

    // Upper lids: sleepy (idle) / paused (break). Blink occasionally otherwise.
    let blink = matches!(state, BuddyState::Focus | BuddyState::Working) && (t % 4.0) < 0.12;
    if matches!(state, BuddyState::Idle | BuddyState::Break) || blink {
        for x0 in [68.0f32, 140.0] {
            let mut lid = Path::new();
            // M68 134 A24 27.5 0 0 1 116 134 Z — upper half ellipse.
            lid.move_to(x0, 134.0);
            lid.arc(x0, 134.0 - 27.5, 48.0, 55.0, 180.0, 180.0);
            lid.close();
            c.fill_path(&lid, CREAM);
            c.stroke_path(&lid, SAND, 2.5, true);
        }
    }
    // Lower lids: smiling eyes when celebrating.
    if state == BuddyState::Celebrating {
        for (x0, cx) in [(67.0f32, 92.0f32), (139.0, 164.0)] {
            let mut lid = Path::new();
            lid.move_to(x0, 160.5).line_to(x0, 147.0).quad_to(cx, 135.0, x0 + 50.0, 147.0).line_to(x0 + 50.0, 160.5).close();
            c.fill_path(&lid, CREAM);
            let mut edge = Path::new();
            edge.move_to(x0 + 3.0, 147.0).quad_to(cx, 136.0, x0 + 47.0, 147.0);
            c.stroke_path(&edge, SAND, 2.5, true);
        }
    }

    // Beak.
    let mut beak = Path::new();
    beak.move_to(116.0, 152.0).line_to(140.0, 152.0).line_to(128.0, 170.0).close();
    c.fill_path(&beak, AMBER);
    c.stroke_path(&beak, AMBER, 8.0, true);

    c.restore(body_state);
    c.restore(saved);
}
