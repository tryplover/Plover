import { useEffect, useState } from "react";

export function useReducedMotion() {
  const [query] = useState(() =>
    matchMedia("(prefers-reduced-motion: reduce)"),
  );
  const [reduced, setReduced] = useState(query.matches);
  useEffect(() => {
    const sync = () => setReduced(query.matches);
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, [query]);
  return reduced;
}
