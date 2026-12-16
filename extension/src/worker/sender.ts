import type { Command } from "@/shared/messages";

export const CONTENT_SCRIPT_COMMANDS: readonly Command["type"][] = [
  "buddy/dragHintSeen",
  "task/startRecent",
  "timer/pause",
  "timer/resume",
];

interface Sender {
  id?: string;
  url?: string;
}

export function isExtensionPageSender(
  sender: Sender,
  extensionId: string,
  extensionBaseUrl: string,
): boolean {
  return (
    sender.id === extensionId &&
    sender.url !== undefined &&
    sender.url.startsWith(extensionBaseUrl)
  );
}

export function commandAllowedFrom(
  cmd: Command,
  sender: Sender,
  extensionId: string,
  extensionBaseUrl: string,
): boolean {
  if (sender.url === undefined) return false;
  if (isExtensionPageSender(sender, extensionId, extensionBaseUrl)) return true;
  return (
    sender.id === extensionId && CONTENT_SCRIPT_COMMANDS.includes(cmd.type)
  );
}
