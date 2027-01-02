import { cleanBlocklist } from "@/features/blocking/domains";
import { hostMatchesDomain } from "@/shared/host";

export type Peeks = Record<string, number>;

export const PEEK_MIN_MINUTES = 1;
export const PEEK_MAX_MINUTES = 15;
export const PEEK_DEFAULT_MINUTES = 5;

export function isPeekMinutes(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= PEEK_MIN_MINUTES &&
    value <= PEEK_MAX_MINUTES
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
  const lowerHost = host.toLowerCase();
  return cleanBlocklist(blocklist).filter((domain) =>
    hostMatchesDomain(lowerHost, domain),
  );
}

export function peekOpenUntil(
  host: string,
  blockedSites: string[],
  peeks: Peeks,
  nowMs: number,
): number | null {
  const ends = peekDomainsFor(host, blockedSites).map(
    (domain) => peeks[domain] ?? 0,
  );
  const until = Math.min(...ends);
  return ends.length > 0 && until > nowMs ? until : null;
}

export function withoutPeeked(
  blocklist: string[],
  peeked: readonly string[],
): string[] {
  return cleanBlocklist(blocklist).filter((domain) => !peeked.includes(domain));
}
