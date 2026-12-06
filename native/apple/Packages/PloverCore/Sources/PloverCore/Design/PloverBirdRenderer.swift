import CoreGraphics
import Foundation

/// CoreGraphics port of extension/src/ui/components/Buddy.tsx + Buddy.css (viewBox 256×280, y-down).
/// One drawing shared by the SwiftUI view, the shield icon and the PiP frames.
public enum PloverBirdRenderer {
    public static let viewBox = CGSize(width: 256, height: 280)

    /// Draws the bird aspect-fit into `rect`. Pass `flipped: true` for y-up contexts (raw bitmaps, pixel buffers).
    /// `time` drives the loops; `stateElapsed` drives one-shot motion (the celebrate hop).
    public static func draw(
        in ctx: CGContext, rect: CGRect, state: BuddyAnimationState, time: Double = 0,
        stateElapsed: Double = 10, reduceMotion: Bool = false, flipped: Bool = false
    ) {
        let scale = min(rect.width / viewBox.width, rect.height / viewBox.height)
        ctx.saveGState()
        if flipped {
            ctx.translateBy(x: 0, y: rect.maxY + rect.minY)
            ctx.scaleBy(x: 1, y: -1)
        }
        ctx.translateBy(x: rect.midX - viewBox.width * scale / 2, y: rect.midY - viewBox.height * scale / 2)
        ctx.scaleBy(x: scale, y: scale)
        drawBird(ctx, pose(state, time: time, stateElapsed: stateElapsed, reduceMotion: reduceMotion))
        ctx.restoreGState()
    }

    struct Pose: Equatable {
        var bodySX = 1.0, bodySY = 1.0, bodyTY = 0.0
        var headRot = 0.0, faceTX = 0.0
        var browsTY = 0.0, browLRot = 0.0, browRRot = 0.0
        var eyesSY = 1.0, pupilTX = 0.0
        var wingTY = 0.0, wlRot = 0.0, wrRot = 0.0
        var lidUp = 0.0, lidLow = 0.0
        var zOpacity = 0.0, zTX = 0.0, zTY = 0.0, dots = 0.0, spark = 0.0
    }

    static func pose(_ state: BuddyAnimationState, time t: Double, stateElapsed: Double, reduceMotion: Bool) -> Pose {
        var p = Pose()
        let loop = !reduceMotion
        if loop, [.idle, .working, .break, .nudging].contains(state) {
            let s = (1 - cos(2 * .pi * t / 5)) / 2
            p.bodySX = 1 + 0.02 * s
            p.bodySY = 1 + 0.015 * s
        }
        switch state {
        case .idle:
            break
        case .working:
            p.browsTY = -1
            p.pupilTX = 2
            if loop {
                p.eyesSY = keyframes(t, period: 5, [(0, 1), (0.92, 1), (0.95, 0.1), (1, 1)])
                p.faceTX = keyframes(t, period: 9, [(0, 0), (0.4, 0), (0.5, -7), (0.7, -7), (1, 0)])
            }
        case .focus:
            p.browsTY = -1
            p.pupilTX = 2
            p.bodySX = 0.86
            p.bodySY = 0.86
            p.wingTY = 8
        case .break:
            p.browsTY = 6
            p.browLRot = -6
            p.browRRot = 6
            p.lidUp = 1
            p.headRot = -9
            p.zOpacity = 1
            if loop {
                let phase = t.truncatingRemainder(dividingBy: 3) / 3
                p.zTX = 8 * phase
                p.zTY = 8 - 18 * phase
                p.zOpacity = keyframes(t, period: 3, [(0, 0), (0.3, 1), (0.7, 1), (1, 0)])
            }
        case .nudging:
            p.browsTY = -8
            p.dots = 1
            p.headRot = 6
            if loop { p.wrRot = keyframes(t, period: 1.6, [(0, 0), (0.4, -38), (0.7, -22), (1, 0)]) }
        case .celebrating:
            p.browsTY = -8
            p.lidLow = 1
            p.spark = 1
            p.wlRot = 40
            p.wrRot = -40
            if loop, stateElapsed < 1.4 {
                let u = stateElapsed / 1.4
                p.bodyTY = keyframes(u, period: 1, [(0, 0), (0.12, 0), (0.4, -22), (0.7, 0), (1, 0)])
                p.bodySX = keyframes(u, period: 1, [(0, 1), (0.12, 1.06), (0.4, 0.98), (0.7, 1), (1, 1)])
                p.bodySY = keyframes(u, period: 1, [(0, 1), (0.12, 0.94), (0.4, 1.03), (0.7, 1), (1, 1)])
            }
        }
        return p
    }

    /// Linear interpolation through (fraction, value) stops of a looping animation.
    static func keyframes(_ t: Double, period: Double, _ stops: [(Double, Double)]) -> Double {
        let f = (t.truncatingRemainder(dividingBy: period) + period).truncatingRemainder(dividingBy: period) / period
        for (a, b) in zip(stops, stops.dropFirst()) where f <= b.0 {
            let span = b.0 - a.0
            return span <= 0 ? b.1 : a.1 + (b.1 - a.1) * (f - a.0) / span
        }
        return stops.last?.1 ?? 0
    }

    // MARK: - Palette

    static let cream = rgb(0xF3EEE1), belly = rgb(0xFAF6EC), ink = rgb(0x2F4236), sand = rgb(0xD9CFB4)
    static let amber = rgb(0xE3B55B), sage = rgb(0x5E7F6B), white = rgb(0xFFFFFF)
    static let edge = rgb(0x2F4236, 0.28)

    static func rgb(_ hex: UInt32, _ alpha: CGFloat = 1) -> CGColor {
        CGColor(
            srgbRed: CGFloat((hex >> 16) & 0xFF) / 255, green: CGFloat((hex >> 8) & 0xFF) / 255,
            blue: CGFloat(hex & 0xFF) / 255, alpha: alpha
        )
    }

    // MARK: - Drawing

    static func drawBird(_ ctx: CGContext, _ p: Pose) {
        fill(ctx, ellipse(128, 262, 70, 9), rgb(0xD9CFB4, 0.55))
        drawExtras(ctx, p)

        group(ctx, origin: (128, 250), translate: (0, p.bodyTY), scale: (p.bodySX, p.bodySY)) {
            for cx in [108.0, 148.0] { fill(ctx, ellipse(cx, 244, 11, 6), sand, stroke: edge, width: 3) }
            drawWing(ctx, cx: 27.1, tilt: 22, origin: (38, 149), rot: p.wlRot, ty: p.wingTY)
            drawWing(ctx, cx: 228.9, tilt: -22, origin: (218, 149), rot: p.wrRot, ty: p.wingTY)
            group(ctx, origin: (128, 143), rotate: p.headRot) {
                drawHead(ctx, p)
            }
        }
    }

    static func drawExtras(_ ctx: CGContext, _ p: Pose) {
        if p.zOpacity > 0 {
            alpha(ctx, p.zOpacity) {
                ctx.translateBy(x: p.zTX, y: p.zTY)
                let z = CGMutablePath()
                z.move(to: CGPoint(x: 196, y: 34))
                z.addLine(to: CGPoint(x: 218, y: 34))
                z.addLine(to: CGPoint(x: 196, y: 60))
                z.addLine(to: CGPoint(x: 218, y: 60))
                stroke(ctx, z, sage, width: 7)
            }
        }
        if p.dots > 0 {
            alpha(ctx, p.dots) {
                for (cx, a) in [(180.0, 0.45), (200, 0.7), (220, 1)] { fill(ctx, ellipse(cx, 30, 6, 6), rgb(0x5E7F6B, a)) }
            }
        }
        if p.spark > 0 {
            alpha(ctx, p.spark) {
                fill(ctx, sparkle(cx: 214, cy: 41, r: 19, inner: 5), amber)
                fill(ctx, sparkle(cx: 40, cy: 51, r: 11, inner: 3), amber)
            }
        }
    }

    static func drawWing(_ ctx: CGContext, cx: Double, tilt: Double, origin: (Double, Double), rot: Double, ty: Double) {
        group(ctx, origin: origin, translate: (0, ty), rotate: rot) {
            group(ctx, origin: (cx, 176), rotate: tilt) {
                fill(ctx, ellipse(cx, 176, 15.3, 29.8), sand, stroke: edge, width: 3)
            }
        }
    }

    static func drawHead(_ ctx: CGContext, _ p: Pose) {
        fill(ctx, egg(top: 40, bottom: 246, left: 26, right: 230, shoulder: 92, hip: 212, topX: 62, bottomX: 58), cream, stroke: sand, width: 5)
        ctx.saveGState()
        ctx.addPath(egg(top: 42.5, bottom: 243.5, left: 28.5, right: 227.5, shoulder: 93, hip: 210, topX: 60, bottomX: 57))
        ctx.clip()
        fill(ctx, ellipse(128, 232, 78, 56), belly)
        ctx.restoreGState()

        group(ctx, origin: (0, 0), translate: (p.faceTX, 0)) {
            group(ctx, origin: (0, 0), translate: (0, p.browsTY)) {
                group(ctx, origin: (104, 107), rotate: p.browLRot) {
                    stroke(ctx, quad((80, 107.5), (92, 102.5), (104, 106.5)), sand, width: 7)
                }
                group(ctx, origin: (152, 107), rotate: p.browRRot) {
                    stroke(ctx, quad((176, 107.5), (164, 102.5), (152, 106.5)), sand, width: 7)
                }
            }
            group(ctx, origin: (128, 132), scale: (1, p.eyesSY)) {
                for cx in [92.0, 164.0] {
                    fill(ctx, ellipse(cx, 132, 21, 24.5), white, stroke: sand, width: 2.5)
                    group(ctx, origin: (0, 0), translate: (p.pupilTX, 0)) {
                        fill(ctx, ellipse(cx, 133, 9.5, 9.5), ink)
                        fill(ctx, ellipse(cx + 3.325, 129.675, 2.9, 2.9), white)
                    }
                }
            }
            if p.lidUp > 0 {
                alpha(ctx, p.lidUp) {
                    for cx in [92.0, 164.0] {
                        let lid = CGMutablePath()
                        lid.addArc(center: .zero, radius: 1, startAngle: .pi, endAngle: 2 * .pi, clockwise: false,
                                   transform: CGAffineTransform(translationX: cx, y: 134).scaledBy(x: 24, y: 27.5))
                        lid.closeSubpath()
                        fill(ctx, lid, cream, stroke: sand, width: 2.5)
                    }
                }
            }
            if p.lidLow > 0 {
                alpha(ctx, p.lidLow) {
                    for cx in [92.0, 164.0] {
                        let lid = CGMutablePath()
                        lid.move(to: CGPoint(x: cx - 25, y: 160.5))
                        lid.addLine(to: CGPoint(x: cx - 25, y: 147))
                        lid.addQuadCurve(to: CGPoint(x: cx + 25, y: 147), control: CGPoint(x: cx, y: 135))
                        lid.addLine(to: CGPoint(x: cx + 25, y: 160.5))
                        lid.closeSubpath()
                        fill(ctx, lid, cream)
                        stroke(ctx, quad((cx - 22, 147), (cx, 136), (cx + 22, 147)), sand, width: 2.5)
                    }
                }
            }
            let beak = CGMutablePath()
            beak.addLines(between: [CGPoint(x: 116, y: 152), CGPoint(x: 140, y: 152), CGPoint(x: 128, y: 170)])
            beak.closeSubpath()
            fill(ctx, beak, amber, stroke: amber, width: 8)
        }
    }

    // MARK: - Path helpers

    static func ellipse(_ cx: Double, _ cy: Double, _ rx: Double, _ ry: Double) -> CGPath {
        CGPath(ellipseIn: CGRect(x: cx - rx, y: cy - ry, width: 2 * rx, height: 2 * ry), transform: nil)
    }

    /// The egg body: `M128 top C(128+topX) top, right shoulder, right 150 C right hip, (128+bottomX) bottom, 128 bottom …` mirrored.
    static func egg(top: Double, bottom: Double, left: Double, right: Double, shoulder: Double, hip: Double, topX: Double, bottomX: Double) -> CGPath {
        let p = CGMutablePath()
        p.move(to: CGPoint(x: 128, y: top))
        p.addCurve(to: CGPoint(x: right, y: 150), control1: CGPoint(x: 128 + topX, y: top), control2: CGPoint(x: right, y: shoulder))
        p.addCurve(to: CGPoint(x: 128, y: bottom), control1: CGPoint(x: right, y: hip), control2: CGPoint(x: 128 + bottomX, y: bottom))
        p.addCurve(to: CGPoint(x: left, y: 150), control1: CGPoint(x: 128 - bottomX, y: bottom), control2: CGPoint(x: left, y: hip))
        p.addCurve(to: CGPoint(x: 128, y: top), control1: CGPoint(x: left, y: shoulder), control2: CGPoint(x: 128 - topX, y: top))
        p.closeSubpath()
        return p
    }

    static func quad(_ a: (Double, Double), _ c: (Double, Double), _ b: (Double, Double)) -> CGPath {
        let p = CGMutablePath()
        p.move(to: CGPoint(x: a.0, y: a.1))
        p.addQuadCurve(to: CGPoint(x: b.0, y: b.1), control: CGPoint(x: c.0, y: c.1))
        return p
    }

    /// Four-point star like the `x-spark` paths: tips at r, waist at r·(5/19).
    static func sparkle(cx: Double, cy: Double, r: Double, inner: Double) -> CGPath {
        let p = CGMutablePath()
        let pts: [(Double, Double)] = [(0, -r), (inner, -inner), (r, 0), (inner, inner), (0, r), (-inner, inner), (-r, 0), (-inner, -inner)]
        p.addLines(between: pts.map { CGPoint(x: cx + $0.0, y: cy + $0.1) })
        p.closeSubpath()
        return p
    }

    static func fill(_ ctx: CGContext, _ path: CGPath, _ color: CGColor, stroke: CGColor? = nil, width: CGFloat = 0) {
        ctx.addPath(path)
        ctx.setFillColor(color)
        if let stroke {
            ctx.setStrokeColor(stroke)
            ctx.setLineWidth(width)
            ctx.setLineJoin(.round)
            ctx.drawPath(using: .fillStroke)
        } else {
            ctx.fillPath()
        }
    }

    static func stroke(_ ctx: CGContext, _ path: CGPath, _ color: CGColor, width: CGFloat) {
        ctx.addPath(path)
        ctx.setStrokeColor(color)
        ctx.setLineWidth(width)
        ctx.setLineCap(.round)
        ctx.setLineJoin(.round)
        ctx.strokePath()
    }

    /// CSS `transform-origin` semantics: translate(origin) · translate · rotate · scale · translate(-origin).
    static func group(
        _ ctx: CGContext, origin: (Double, Double), translate: (Double, Double) = (0, 0), rotate: Double = 0,
        scale: (Double, Double) = (1, 1), _ body: () -> Void
    ) {
        ctx.saveGState()
        ctx.translateBy(x: origin.0 + translate.0, y: origin.1 + translate.1)
        if rotate != 0 { ctx.rotate(by: rotate * .pi / 180) }
        ctx.scaleBy(x: scale.0, y: scale.1)
        ctx.translateBy(x: -origin.0, y: -origin.1)
        body()
        ctx.restoreGState()
    }

    static func alpha(_ ctx: CGContext, _ a: Double, _ body: () -> Void) {
        ctx.saveGState()
        ctx.setAlpha(a)
        ctx.beginTransparencyLayer(auxiliaryInfo: nil)
        body()
        ctx.endTransparencyLayer()
        ctx.restoreGState()
    }
}
