import { describe, expect, it } from "vitest";
import { birdFrame, moodFor, type BirdMood } from "@/ui/visuals/bird/motion";
import { BIRD_PARAMS, birdGeometry } from "@/ui/visuals/bird/params";

type Frame = ReturnType<typeof birdFrame>;

const frame = (
  mood: BirdMood,
  ts: number,
  sinceSquash = Infinity,
  framing: "full" | "face" = "full",
) => birdFrame(BIRD_PARAMS, { mood, ts, sinceSquash, framing });

const amp = (mood: BirdMood, pick: (f: Frame) => number) => {
  let max = 0;
  for (let ts = 0; ts < 40; ts += 0.05)
    max = Math.max(max, Math.abs(pick(frame(mood, ts))));
  return max;
};

describe("moodFor", () => {
  it("maps buddy states to moods", () => {
    expect(moodFor("idle")).toBe("idle");
    expect(moodFor("working")).toBe("idle");
    expect(moodFor("break")).toBe("idle");
    expect(moodFor("nudging")).toBe("idle");
    expect(moodFor("focus")).toBe("focus");
    expect(moodFor("celebrating")).toBe("done");
  });
});

describe("birdFrame", () => {
  it("blinks at the end of each blink period", () => {
    const bl = BIRD_PARAMS.blinkEvery;
    expect(frame("idle", 1).blink).toBe(0);
    expect(frame("idle", bl - 0.05).blink).toBe(1);
    expect(frame("idle", bl * 2 - 0.05).blink).toBe(1);
    expect(frame("idle", bl + 0.5).blink).toBe(0);
  });

  it("bobs only when done", () => {
    expect(amp("done", (frame) => frame.bob)).toBeGreaterThan(0.05);
    expect(amp("idle", (frame) => frame.bob)).toBe(0);
    expect(amp("focus", (frame) => frame.bob)).toBe(0);
  });

  it("squashes after a poke and settles within 1.6 s", () => {
    expect(frame("idle", 0, 0.1).sq).not.toBeCloseTo(1, 3);
    expect(frame("idle", 0, 1.6).sq).toBeCloseTo(1, 10);
    expect(frame("idle", 0).sq).toBeCloseTo(1, 10);
  });

  it("ducks the peek bird on a poke", () => {
    expect(frame("peek", 0, 0.35).bob).toBeLessThan(-0.2);
    expect(frame("peek", 0, 1).bob).toBe(0);
  });

  it("calms breathing and sway in focus", () => {
    expect(amp("focus", (frame) => frame.sq - 1)).toBeCloseTo(
      0.6 * amp("idle", (frame) => frame.sq - 1),
      3,
    );
    expect(amp("focus", (frame) => frame.lean)).toBeCloseTo(
      0.6 * amp("idle", (frame) => frame.lean),
      3,
    );
  });

  it("centres the face framing on the head and zooms in", () => {
    const full = frame("idle", 0);
    const face = frame("idle", 0, Infinity, "face");
    expect(face.frameY).toBeCloseTo(birdGeometry(BIRD_PARAMS).headY, 1);
    expect(face.zoom).toBeCloseTo(BIRD_PARAMS.zoom * 0.42);
    expect(full.zoom).toBe(BIRD_PARAMS.zoom);
  });

  it("anchors the peek head like the face", () => {
    expect(frame("peek", 0).frameY).toBeCloseTo(
      BIRD_PARAMS.frameY + birdGeometry(BIRD_PARAMS).headY - 0.5,
    );
  });
});

describe("birdGeometry", () => {
  it("derives the locked body and head heights", () => {
    const geometry = birdGeometry(BIRD_PARAMS);
    expect(geometry.bodyBottom).toBeCloseTo(-0.8);
    expect(geometry.bodyCY).toBeCloseTo(-0.34);
    expect(geometry.headY).toBeCloseTo(0.28);
  });
});
