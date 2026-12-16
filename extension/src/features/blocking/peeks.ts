import { cleanBlocklist } from "@/features/blocking/domains";
import { hostMatchesDomain } from "@/shared/host";

export type Peeks = Record<string, number>;

export const PEEK_MIN_MINUTES = 1;
export const PEEK_MAX_MINUTES = 15;
export const PEEK_DEFAULT_MINUTES = 5;

export function isPeekMinutes(n: unknown): n is number {
  return (
    typeof n === "number" &&
    Number.isInteger(n) &&
    n >= PEEK_MIN_MINUTES &&
    n <= PEEK_MAX_MINUTES
  );
}

export function activePeeks(peeks: Peeks, nowMs: number): Peeks {
  return Object.fromEntries(
    Object.entries(peeks).filter(([, until]) => until > nowMs),
  );
}

export function nextPeekEnd(peeks: Peeks): number | null {
  const ends = Object.values(peeks);
  return ends.length ? Math.min(...ends) : null;
}

export function peekDomainsFor(host: string, blocklist: string[]): string[] {
  const h = host.toLowerCase();
  return cleanBlocklist(blocklist).filter((d) => hostMatchesDomain(h, d));
}

export function withoutPeeked(
  blocklist: string[],
  peeked: readonly string[],
): string[] {
  return cleanBlocklist(blocklist).filter((d) => !peeked.includes(d));
}
