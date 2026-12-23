import { useClock } from "@/ui/hooks/useClock";
import { useStoredState } from "@/ui/hooks/useStoredState";

export function useExtensionState() {
  const now = useClock();
  return { ...useStoredState(), now };
}
