import { PRO_FEATURE_NOTE, canUsePresets } from "@/features/plan/limits";
import type { Command, CommandResult } from "@/shared/messages";
import {
  getLocal,
  setLocal,
  getSettings,
  timerConfig,
  updateSettings,
} from "@/shared/storage";
import { registerHandler } from "@/worker/controller";

type PresetCommand<T extends Command["type"]> = Extract<Command, { type: T }>;

export function registerPresetHandlers() {
  registerHandler("preset/save", savePreset);
  registerHandler("preset/apply", applyPreset);
  registerHandler("preset/delete", deletePreset);
}

async function savePreset(
  cmd: PresetCommand<"preset/save">,
): Promise<CommandResult> {
  if (!(await hasPresets())) return refusePresets();
  const name = typeof cmd.name === "string" ? cmd.name.trim() : "";
  if (!name || name.length > 40)
    return { ok: false, error: "Enter a name with 1 to 40 characters." };
  const presets = await getLocal("presets");
  if (
    presets.some((preset) => preset.name.toLowerCase() === name.toLowerCase())
  )
    return { ok: false, error: "This name is in use." };
  const config = timerConfig(await getSettings());
  await setLocal({
    presets: [...presets, { name, id: crypto.randomUUID(), config }],
  });
  return { ok: true };
}

async function applyPreset({
  id,
}: PresetCommand<"preset/apply">): Promise<CommandResult> {
  if (!(await hasPresets())) return refusePresets();
  if ((await getLocal("timer")).phase !== "idle")
    return { ok: false, error: "Stop the Pomodoro timer first." };
  const item = (await getLocal("presets")).find((preset) => preset.id === id);
  if (!item) return { ok: false, error: "This preset no longer exists." };
  await updateSettings(item.config);
  return { ok: true };
}

async function deletePreset({
  id,
}: PresetCommand<"preset/delete">): Promise<CommandResult> {
  const presets = await getLocal("presets");
  await setLocal({ presets: presets.filter((preset) => preset.id !== id) });
  return { ok: true };
}

async function hasPresets(): Promise<boolean> {
  return canUsePresets((await getLocal("plan")).plan);
}

function refusePresets(): CommandResult {
  return { ok: false, error: PRO_FEATURE_NOTE.presets };
}
