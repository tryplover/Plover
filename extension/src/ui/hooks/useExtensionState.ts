import { useEffect, useState } from "react";
import { useStoredState } from "@/ui/hooks/useStoredState";

export function useExtensionState() {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  return { ...useStoredState(), now };
}
