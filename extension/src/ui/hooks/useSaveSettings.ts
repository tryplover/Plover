import { useState } from "react";
import { updateSettings } from "@/shared/storage";
import type { Settings } from "@/shared/types";

export type SaveOutcome = "saved" | "full" | "failed";

export type SaveSettings = (patch: Partial<Settings>) => Promise<SaveOutcome>;

const SAVE_ERRORS: Record<SaveOutcome, string> = {
  saved: "",
  full: "Your settings are full. Remove a few blocked or hidden sites and try again.",
  failed: "I couldn't save that. Wait a moment and try again.",
};

export async function saveSettings(
  patch: Partial<Settings>,
): Promise<SaveOutcome> {
  try {
    await updateSettings(patch);
    return "saved";
  } catch (error) {
    console.error("Plover could not save a setting", error);
    return /quota_?bytes/i.test(String(error)) ? "full" : "failed";
  }
}

export function useSaveSettings() {
  const [error, setError] = useState("");
  const save: SaveSettings = async (patch) => {
    const outcome = await saveSettings(patch);
    setError(SAVE_ERRORS[outcome]);
    return outcome;
  };
  return { save, error };
}
