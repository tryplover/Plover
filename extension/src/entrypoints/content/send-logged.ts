import { sendCommand, type Command } from "@/shared/messages";

export async function sendLogged(command: Command): Promise<boolean> {
  const result = await sendCommand(command);
  if (!result.ok)
    console.error(`Plover command ${command.type} failed`, result.error);
  return result.ok;
}
