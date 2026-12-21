import { fakeBrowser } from "wxt/testing/fake-browser";
import { beforeEach, expect, it } from "vitest";
import { registerPresetHandlers } from "@/features/preset/worker";
import { dispatch } from "@/worker/controller";
import {
  setLocal,
  getLocal,
  getSettings,
  updateSettings,
} from "@/shared/storage";

const PAID = { plan: "paid" as const, checkedAt: 1, trialEndsAt: null };
const FREE = { plan: "free" as const, checkedAt: 1, trialEndsAt: null };
const PRO_ONLY = { ok: false, error: "Timer presets are part of Plover Pro." };

beforeEach(async () => {
  fakeBrowser.reset();
  registerPresetHandlers();
  await fakeBrowser.storage.local.set({ "sb-test-auth-token": "{}" });
  await setLocal({ needsSignIn: false, plan: PAID });
});
it("saves the four timer settings and restores only these values", async () => {
  const config = {
    workMinutes: 45,
    shortBreakMinutes: 7,
    longBreakMinutes: 20,
    blocksPerLongBreak: 3,
  };
  await updateSettings(config);
  expect((await dispatch({ type: "preset/save", name: "  Writing " })).ok).toBe(
    true,
  );
  const [preset] = await getLocal("presets");
  if (!preset) throw Error("Missing preset");
  expect(preset.name).toBe("Writing");
  expect((await dispatch({ type: "preset/save", name: "writing" })).ok).toBe(
    false,
  );
  await updateSettings({
    workMinutes: 15,
    shortBreakMinutes: 3,
    longBreakMinutes: 10,
    blocksPerLongBreak: 5,
    focusNudgeMinutes: 35,
    blocklist: ["example.org"],
  });
  const timer = await getLocal("timer");
  await setLocal({ timer: { ...timer, phase: "work" } });
  expect((await dispatch({ type: "preset/apply", id: preset.id })).ok).toBe(
    false,
  );
  expect((await getSettings()).workMinutes).toBe(15);
  await setLocal({ timer });
  expect((await dispatch({ type: "preset/apply", id: preset.id })).ok).toBe(
    true,
  );
  expect(await getSettings()).toMatchObject({
    ...config,
    focusNudgeMinutes: 35,
    blocklist: ["example.org"],
  });
  await dispatch({ type: "preset/delete", id: preset.id });
  expect(await getLocal("presets")).toEqual([]);
  expect((await dispatch({ type: "preset/apply", id: preset.id })).ok).toBe(
    false,
  );
  expect(await getSettings()).toMatchObject(config);
});
it("rejects missing, oversized and signed-out names", async () => {
  for (const name of ["  ", "x".repeat(41)])
    expect((await dispatch({ type: "preset/save", name })).ok).toBe(false);
  await setLocal({ needsSignIn: true });
  expect((await dispatch({ type: "preset/save", name: "Test" })).ok).toBe(
    false,
  );
  expect(await getLocal("presets")).toEqual([]);
});
it("refuses save and apply on Free, keeps saved presets and still deletes", async () => {
  await updateSettings({ workMinutes: 45 });
  await dispatch({ type: "preset/save", name: "Deep work" });
  const [preset] = await getLocal("presets");
  if (!preset) throw Error("Missing preset");
  await updateSettings({ workMinutes: 25 });
  await setLocal({ plan: FREE });
  expect(await dispatch({ type: "preset/save", name: "Other" })).toEqual(
    PRO_ONLY,
  );
  expect(await dispatch({ type: "preset/apply", id: preset.id })).toEqual(
    PRO_ONLY,
  );
  expect((await getSettings()).workMinutes).toBe(25);
  expect(await getLocal("presets")).toEqual([preset]);
  await setLocal({ plan: PAID });
  expect((await dispatch({ type: "preset/apply", id: preset.id })).ok).toBe(
    true,
  );
  expect((await getSettings()).workMinutes).toBe(45);
  await setLocal({ plan: FREE });
  expect((await dispatch({ type: "preset/delete", id: preset.id })).ok).toBe(
    true,
  );
  expect(await getLocal("presets")).toEqual([]);
});
