import { useRefreshableClock } from "@/ui/hooks/useClock";
import { useStoredState } from "@/ui/hooks/useStoredState";

// A new phase ends a whole block after its start, so a clock up to a second behind shows 25:01.
export function useExtensionState() {
  const { now, refresh } = useRefreshableClock(Date.now);
  return { ...useStoredState(refresh), now };
}
