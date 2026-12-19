import {
  getLocal,
  setLocal,
  getSettings,
  timerConfig,
  updateSettings,
} from "@/shared/storage";
import { proPreview } from "@/shared/preview";
import { registerHandler } from "@/worker/controller";

export function registerPresetHandlers() {
  if (!proPreview) return;
  registerHandler("preset/save", async (cmd) => {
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
  });
  registerHandler("preset/apply", async ({ id }) => {
    if ((await getLocal("timer")).phase !== "idle")
      return { ok: false, error: "Stop the Pomodoro timer first." };
    const item = (await getLocal("presets")).find((preset) => preset.id === id);
    if (!item) return { ok: false, error: "This preset no longer exists." };
    await updateSettings(item.config);
    return { ok: true };
  });
  registerHandler("preset/delete", async ({ id }) => {
    const presets = await getLocal("presets");
    await setLocal({ presets: presets.filter((preset) => preset.id !== id) });
    return { ok: true };
  });
}
