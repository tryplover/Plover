import { withoutPeeked } from "@/features/blocking/peeks";
import { hasHostAccess } from "@/features/site-access/origins";

export const BLOCKED_PAGE = "/blocked.html";

const ANY_HTTP_URL = "^https?://.*$";

const FROM_TAB = "from=tab&";
const UNLOCK_HASH = "unlock";

export function unlockPagePath() {
  return `${BLOCKED_PAGE}#${UNLOCK_HASH}` as const;
}

export function blockedPageFor(
  blockedPageUrl: string,
  url: string,
  fromTab = false,
): string {
  return `${blockedPageUrl}#${fromTab ? FROM_TAB : ""}${url}`;
}

function hashBody(hash: string): string {
  return hash.startsWith("#") ? hash.slice(1) : hash;
}

export function redirectedFromTab(hash: string): boolean {
  return hashBody(hash).startsWith(FROM_TAB);
}

export function wantsToEndFocus(hash: string): boolean {
  return hashBody(hash) === UNLOCK_HASH;
}

export function blockedDestination(hash: string): string | null {
  const body = hashBody(hash);
  const raw = body.startsWith(FROM_TAB) ? body.slice(FROM_TAB.length) : body;
  try {
    const url = new URL(raw);
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.href
      : null;
  } catch {
    return null;
  }
}

export function buildRules(
  blocklist: string[],
  origins: string[],
  blockedPageUrl: string,
  peeked: readonly string[] = [],
): chrome.declarativeNetRequest.Rule[] {
  return withoutPeeked(blocklist, peeked).map((domain, index) => ({
    id: index + 1,
    priority: 1,
    action: hasHostAccess(domain, origins)
      ? {
          type: "redirect" as chrome.declarativeNetRequest.RuleActionType,
          redirect: {
            regexSubstitution: blockedPageFor(blockedPageUrl, "\\0"),
          },
        }
      : { type: "block" as chrome.declarativeNetRequest.RuleActionType },
    condition: {
      regexFilter: ANY_HTTP_URL,
      requestDomains: [domain],
      resourceTypes: [
        "main_frame" as chrome.declarativeNetRequest.ResourceType,
      ],
    },
  }));
}
