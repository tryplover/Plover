//! Thin safe-ish wrapper over the GDI+ flat API: antialiased shapes, paths,
//! text, and 32-bpp premultiplied bitmaps (for per-pixel-alpha windows/icons).

#![allow(clippy::too_many_arguments)]

use std::sync::Once;
use windows::core::PCWSTR;
use windows::Win32::Graphics::Gdi::HDC;
use windows::Win32::Graphics::GdiPlus::*;
use windows::Win32::UI::WindowsAndMessaging::HICON;

pub const PIXEL_FORMAT_32BPP_PARGB: i32 = 0x000E200B;

// Plover palette.
pub const CREAM: u32 = 0xFFF3EEE1;
pub const BELLY: u32 = 0xFFFAF6EC;
pub const FOREST: u32 = 0xFF2F4236;
pub const SAGE: u32 = 0xFF5E7F6B;
pub const SAND: u32 = 0xFFD9CFB4;
pub const AMBER: u32 = 0xFFE3B55B;
pub const WHITE: u32 = 0xFFFFFFFF;
pub const DANGER: u32 = 0xFF9A453C;

pub fn with_alpha(argb: u32, a: f32) -> u32 {
    let base = (argb >> 24) as f32 / 255.0;
    (((base * a).clamp(0.0, 1.0) * 255.0) as u32) << 24 | (argb & 0x00FF_FFFF)
}

static INIT: Once = Once::new();

pub fn startup() {
    INIT.call_once(|| unsafe {
        let input = GdiplusStartupInput { GdiplusVersion: 1, ..Default::default() };
        let mut token = 0usize;
        let _ = GdiplusStartup(&mut token, &input, std::ptr::null_mut());
        // Intentionally never shut down: lives for the process.
    });
}

pub struct Path {
    p: *mut GpPath,
    cur: (f32, f32),
}

impl Path {
    pub fn new() -> Self {
        startup();
        let mut p = std::ptr::null_mut();
        unsafe { GdipCreatePath(FillModeWinding, &mut p) };
        Self { p, cur: (0.0, 0.0) }
    }
    pub fn move_to(&mut self, x: f32, y: f32) -> &mut Self {
        unsafe { GdipStartPathFigure(self.p) };
        self.cur = (x, y);
        self
    }
    pub fn line_to(&mut self, x: f32, y: f32) -> &mut Self {
        unsafe { GdipAddPathLine(self.p, self.cur.0, self.cur.1, x, y) };
        self.cur = (x, y);
        self
    }
    pub fn cubic_to(&mut self, x1: f32, y1: f32, x2: f32, y2: f32, x: f32, y: f32) -> &mut Self {
        unsafe { GdipAddPathBezier(self.p, self.cur.0, self.cur.1, x1, y1, x2, y2, x, y) };
        self.cur = (x, y);
        self
    }
    pub fn quad_to(&mut self, qx: f32, qy: f32, x: f32, y: f32) -> &mut Self {
        let (x0, y0) = self.cur;
        let c1 = (x0 + 2.0 / 3.0 * (qx - x0), y0 + 2.0 / 3.0 * (qy - y0));
        let c2 = (x + 2.0 / 3.0 * (qx - x), y + 2.0 / 3.0 * (qy - y));
        self.cubic_to(c1.0, c1.1, c2.0, c2.1, x, y)
    }
    /// Elliptical arc inscribed in the given box (GDI+ degrees, clockwise).
    pub fn arc(&mut self, x: f32, y: f32, w: f32, h: f32, start: f32, sweep: f32) -> &mut Self {
        unsafe { GdipAddPathArc(self.p, x, y, w, h, start, sweep) };
        let a = (start + sweep).to_radians();
        self.cur = (x + w / 2.0 + w / 2.0 * a.cos(), y + h / 2.0 + h / 2.0 * a.sin());
        self
    }
    pub fn close(&mut self) -> &mut Self {
        unsafe { GdipClosePathFigure(self.p) };
        self
    }
    pub fn round_rect(x: f32, y: f32, w: f32, h: f32, r: f32) -> Self {
        let r = r.min(w / 2.0).min(h / 2.0);
        let d = r * 2.0;
        let mut p = Path::new();
        p.move_to(x + r, y);
        p.arc(x + w - d, y, d, d, 270.0, 90.0);
        p.arc(x + w - d, y + h - d, d, d, 0.0, 90.0);
        p.arc(x, y + h - d, d, d, 90.0, 90.0);
        p.arc(x, y, d, d, 180.0, 90.0);
        p.close();
        p
    }
}

impl Default for Path {
    fn default() -> Self {
        Self::new()
    }
}

impl Drop for Path {
    fn drop(&mut self) {
        unsafe { GdipDeletePath(self.p) };
    }
}

pub struct Canvas {
    g: *mut GpGraphics,
}

fn wide(s: &str) -> Vec<u16> {
    s.encode_utf16().chain(std::iter::once(0)).collect()
}

impl Canvas {
    fn setup(g: *mut GpGraphics) -> Self {
        unsafe {
            GdipSetSmoothingMode(g, SmoothingModeAntiAlias);
            GdipSetTextRenderingHint(g, TextRenderingHintAntiAliasGridFit);
        }
        Self { g }
    }

    pub fn from_hdc(hdc: HDC) -> Self {
        startup();
        let mut g = std::ptr::null_mut();
        unsafe { GdipCreateFromHDC(hdc, &mut g) };
        Self::setup(g)
    }

    pub fn from_bitmap(b: &Bitmap) -> Self {
        let mut g = std::ptr::null_mut();
        unsafe { GdipGetImageGraphicsContext(b.bmp as *mut GpImage, &mut g) };
        Self::setup(g)
    }

    pub fn clear(&self, argb: u32) {
        unsafe { GdipGraphicsClear(self.g, argb) };
    }

    pub fn save(&self) -> u32 {
        let mut s = 0;
        unsafe { GdipSaveGraphics(self.g, &mut s) };
        s
    }
    pub fn restore(&self, s: u32) {
        unsafe { GdipRestoreGraphics(self.g, s) };
    }
    pub fn translate(&self, dx: f32, dy: f32) {
        unsafe { GdipTranslateWorldTransform(self.g, dx, dy, MatrixOrderPrepend) };
    }
    pub fn scale(&self, sx: f32, sy: f32) {
        unsafe { GdipScaleWorldTransform(self.g, sx, sy, MatrixOrderPrepend) };
    }
    pub fn rotate(&self, deg: f32) {
        unsafe { GdipRotateWorldTransform(self.g, deg, MatrixOrderPrepend) };
    }
    /// Rotate around a point (SVG `rotate(a cx cy)`).
    pub fn rotate_about(&self, deg: f32, cx: f32, cy: f32) {
        self.translate(cx, cy);
        self.rotate(deg);
        self.translate(-cx, -cy);
    }

    fn with_brush(&self, argb: u32, f: impl FnOnce(*mut GpBrush)) {
        unsafe {
            let mut b = std::ptr::null_mut();
            GdipCreateSolidFill(argb, &mut b);
            f(b as *mut GpBrush);
            GdipDeleteBrush(b as *mut GpBrush);
        }
    }

    fn with_pen(&self, argb: u32, width: f32, round: bool, f: impl FnOnce(*mut GpPen)) {
        unsafe {
            let mut p = std::ptr::null_mut();
            GdipCreatePen1(argb, width, UnitPixel, &mut p);
            if round {
                GdipSetPenStartCap(p, LineCapRound);
                GdipSetPenEndCap(p, LineCapRound);
                GdipSetPenLineJoin(p, LineJoinRound);
            }
            f(p);
            GdipDeletePen(p);
        }
    }

    /// Fill an ellipse clipped to `clip` (SVG clipPath).
    pub fn fill_ellipse_clipped(&self, clip: &Path, cx: f32, cy: f32, rx: f32, ry: f32, argb: u32) {
        unsafe {
            GdipSetClipPath(self.g, clip.p, CombineModeReplace);
        }
        self.fill_ellipse(cx, cy, rx, ry, argb);
        unsafe {
            GdipResetClip(self.g);
        }
    }

    pub fn fill_ellipse(&self, cx: f32, cy: f32, rx: f32, ry: f32, argb: u32) {
        self.with_brush(argb, |b| unsafe {
            GdipFillEllipse(self.g, b, cx - rx, cy - ry, rx * 2.0, ry * 2.0);
        });
    }

    pub fn stroke_ellipse(&self, cx: f32, cy: f32, rx: f32, ry: f32, argb: u32, w: f32) {
        let mut p = Path::new();
        unsafe { GdipAddPathEllipse(p.p, cx - rx, cy - ry, rx * 2.0, ry * 2.0) };
        p.close();
        self.stroke_path(&p, argb, w, true);
    }

    pub fn fill_rect(&self, x: f32, y: f32, w: f32, h: f32, argb: u32) {
        self.with_brush(argb, |b| unsafe {
            GdipFillRectangle(self.g, b, x, y, w, h);
        });
    }

    pub fn fill_path(&self, p: &Path, argb: u32) {
        self.with_brush(argb, |b| unsafe {
            GdipFillPath(self.g, b, p.p);
        });
    }

    pub fn stroke_path(&self, p: &Path, argb: u32, w: f32, round: bool) {
        self.with_pen(argb, w, round, |pen| unsafe {
            GdipDrawPath(self.g, pen, p.p);
        });
    }

    pub fn fill_round_rect(&self, x: f32, y: f32, w: f32, h: f32, r: f32, argb: u32) {
        self.fill_path(&Path::round_rect(x, y, w, h, r), argb);
    }

    pub fn stroke_round_rect(&self, x: f32, y: f32, w: f32, h: f32, r: f32, argb: u32, width: f32) {
        self.stroke_path(&Path::round_rect(x, y, w, h, r), argb, width, true);
    }

    /// Draw text in a box. `align`: 0 = left, 1 = centre.
    pub fn text(&self, s: &str, x: f32, y: f32, w: f32, h: f32, size: f32, bold: bool, argb: u32, align: i32) {
        if s.is_empty() {
            return;
        }
        unsafe {
            let fam_name = wide("Segoe UI");
            let mut fam = std::ptr::null_mut();
            if GdipCreateFontFamilyFromName(PCWSTR(fam_name.as_ptr()), std::ptr::null_mut(), &mut fam).0 != 0 {
                return;
            }
            let mut font = std::ptr::null_mut();
            let style = if bold { FontStyleBold.0 } else { FontStyleRegular.0 };
            GdipCreateFont(fam, size, style, UnitPixel, &mut font);
            let mut fmt = std::ptr::null_mut();
            GdipCreateStringFormat(0, 0, &mut fmt);
            GdipSetStringFormatAlign(fmt, if align == 1 { StringAlignmentCenter } else { StringAlignmentNear });
            GdipSetStringFormatLineAlign(fmt, StringAlignmentCenter);
            let rect = RectF { X: x, Y: y, Width: w, Height: h };
            let ws: Vec<u16> = s.encode_utf16().collect();
            self.with_brush(argb, |b| {
                GdipDrawString(self.g, PCWSTR(ws.as_ptr()), ws.len() as i32, font, &rect, fmt, b);
            });
            GdipDeleteStringFormat(fmt);
            GdipDeleteFont(font);
            GdipDeleteFontFamily(fam);
        }
    }
}

impl Drop for Canvas {
    fn drop(&mut self) {
        unsafe { GdipDeleteGraphics(self.g) };
    }
}

/// A GDI+ bitmap over caller-owned premultiplied BGRA memory (e.g. a DIB
/// section), or self-allocated when `scan0` is None.
pub struct Bitmap {
    pub bmp: *mut GpBitmap,
}

impl Bitmap {
    /// # Safety
    /// `scan0` must stay valid for `stride*h` bytes for the bitmap's lifetime.
    pub unsafe fn over(w: i32, h: i32, stride: i32, scan0: *mut u8) -> Self {
        startup();
        let mut bmp = std::ptr::null_mut();
        GdipCreateBitmapFromScan0(w, h, stride, PIXEL_FORMAT_32BPP_PARGB, Some(scan0 as *const u8), &mut bmp);
        Self { bmp }
    }

    pub fn new(w: i32, h: i32) -> Self {
        startup();
        let mut bmp = std::ptr::null_mut();
        unsafe { GdipCreateBitmapFromScan0(w, h, 0, PIXEL_FORMAT_32BPP_PARGB, None, &mut bmp) };
        Self { bmp }
    }

    /// Save as PNG (GDI+ built-in encoder).
    pub fn save_png(&self, path: &std::path::Path) -> bool {
        const PNG_ENCODER: windows::core::GUID = windows::core::GUID::from_u128(0x557cf406_1a04_11d3_9a73_0000f81ef32e);
        let w = wide(&path.to_string_lossy());
        let st = unsafe { GdipSaveImageToFile(self.bmp as *mut GpImage, PCWSTR(w.as_ptr()), &PNG_ENCODER, std::ptr::null()) };
        st.0 == 0
    }

    pub fn to_hicon(&self) -> Option<HICON> {
        let mut icon = HICON::default();
        let st = unsafe { GdipCreateHICONFromBitmap(self.bmp, &mut icon) };
        (st.0 == 0 && !icon.is_invalid()).then_some(icon)
    }
}

impl Drop for Bitmap {
    fn drop(&mut self) {
        unsafe { GdipDisposeImage(self.bmp as *mut GpImage) };
    }
}
