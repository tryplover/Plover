import { hostMatchesDomain, httpHostname } from "@/shared/host";

const HOST = /^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+([a-z]{2,}|xn--[a-z0-9-]+)$/;

export function normalizeDomain(input: string): string | null {
  const trimmed = input.trim().toLowerCase();
  if (!trimmed || /[\s@]/.test(trimmed)) return null;
  let host: string;
  try {
    host = new URL(trimmed.includes("://") ? trimmed : `https://${trimmed}`)
      .hostname;
  } catch {
    return null;
  }
  host = host.replace(/\.$/, "").replace(/^www\./, "");
  return HOST.test(host) ? host : null;
}

const SHORTHANDS: Record<string, string> = {
  yt: "youtube.com",
  fb: "facebook.com",
  ig: "instagram.com",
  insta: "instagram.com",
  x: "x.com",
};

export function siteFromInput(input: string): string | null {
  const word = input.trim().toLowerCase();
  if (Object.hasOwn(SHORTHANDS, word)) return SHORTHANDS[word] ?? null;
  if (/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(word)) return `${word}.com`;
  return normalizeDomain(word);
}

export function droppedPath(input: string): boolean {
  const rest = input.trim().replace(/^[a-z][a-z0-9+.-]*:\/\//i, "");
  const i = rest.search(/[/?#]/);
  return i >= 0 && rest.slice(i) !== "/";
}

export function isBlockedUrl(url: string, blocklist: string[]): boolean {
  const host = httpHostname(url);
  if (!host) return false;
  return cleanBlocklist(blocklist).some((d) => hostMatchesDomain(host, d));
}

export function cleanBlocklist(blocklist: string[]): string[] {
  return blocklist.flatMap((entry) => {
    const d = normalizeDomain(entry);
    return d ? [d] : [];
  });
}

export const STARTER_SITES = [
  "youtube.com",
  "reddit.com",
  "x.com",
  "instagram.com",
  "tiktok.com",
  "facebook.com",
];

export function suggestedSites(blocklist: string[]): string[] {
  const listed = cleanBlocklist(blocklist);
  return STARTER_SITES.filter(
    (site) => !listed.some((d) => hostMatchesDomain(site, d)),
  );
}

export function currentTabDomain(
  url: string | undefined,
  blocklist: string[],
): string | null {
  const host = url ? httpHostname(url) : null;
  const domain = host ? normalizeDomain(host) : null;
  if (!domain || isBlockedUrl(`https://${domain}/`, blocklist)) return null;
  return domain;
}
