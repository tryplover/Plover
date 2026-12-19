import { useCallback, useState } from "react";
import { sendCommand, type Command } from "@/shared/messages";

export function useCommand() {
  const [error, setError] = useState("");
  const run = useCallback(async (command: Command): Promise<boolean> => {
    setError("");
    const result = await sendCommand(command);
    setError(result.ok ? "" : result.error);
    return result.ok;
  }, []);
  const clearError = useCallback(() => setError(""), []);
  return { run, error, clearError };
}
