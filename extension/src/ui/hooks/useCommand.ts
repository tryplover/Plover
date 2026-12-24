import { useCallback, useState } from "react";
import { sendCommand, type Command } from "@/shared/messages";

export function useCommand() {
  const [error, setError] = useState("");
  const send = useCallback(async (command: Command) => {
    setError("");
    const result = await sendCommand(command);
    setError(result.ok ? "" : result.error);
    return result;
  }, []);
  const run = useCallback(
    async (command: Command): Promise<boolean> => (await send(command)).ok,
    [send],
  );
  const clearError = useCallback(() => setError(""), []);
  return { run, send, error, clearError };
}
