import { httpHostname } from "@/shared/host";
import { UNINSTALL_URL } from "@/shared/links";

export const ALL_SITES = "<all_urls>";

export const DISMISS_MS = 7 * 24 * 60 * 60 * 1000;

export function bannerState(
  granted: boolean,
  dismissedUntil: number,
  now: number,
): "hidden" | "show" {
  return granted || now < dismissedUntil ? "hidden" : "show";
}

// Subdomain-wildcard origins (*://*.d/*) come from blocklist grants, which
// unlock the blocked page, not the buddy.
export function buddyMatches(origins: string[]): string[] {
  if (origins.includes(ALL_SITES)) return [ALL_SITES];
  return [
    ...new Set(
      origins.filter(
        (origin) =>
          /^(\*|https?):\/\//.test(origin) && !/^[^:]+:\/\/\*\./.test(origin),
      ),
    ),
  ].sort();
}

export function uninstallUrl(version: string, origins: string[]): string {
  const matches = buddyMatches(origins);
  const site =
    matches[0] === ALL_SITES ? "all" : matches.length > 0 ? "some" : "none";
  return `${UNINSTALL_URL}?v=${version}&site=${site}`;
}

export function originForUrl(url: string | undefined): string | null {
  const host = url ? httpHostname(url) : null;
  return host ? `*://${host}/*` : null;
}

export function siteOrigin(domain: string): string {
  return `*://*.${domain}/*`;
}

export function hasHostAccess(domain: string, origins: string[]): boolean {
  return origins.some((origin) => {
    if (origin === ALL_SITES) return true;
    const match = /^\*:\/\/([^/]+)\/\*$/.exec(origin);
    const host = match?.[1];
    if (!host) return false;
    if (host === "*") return true;
    if (!host.startsWith("*.")) return false;
    const base = host.slice(2);
    return domain === base || domain.endsWith(`.${base}`);
  });
}
