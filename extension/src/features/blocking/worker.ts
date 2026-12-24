import { browser } from "wxt/browser";
import { isBlockedUrl } from "@/features/blocking/domains";
import {
  activePeeks,
  nextPeekEnd,
  peekDomainsFor,
  withoutPeeked,
  type Peeks,
} from "@/features/blocking/peeks";
import {
  BLOCKED_PAGE,
  blockedPageFor,
  buildRules,
} from "@/features/blocking/rules";
import { holdSites, sitesToBlock } from "@/features/blocking/held";
import { getLocal, getSettings, setLocal } from "@/shared/storage";
import { onAlarm } from "@/worker/alarms";

export const PEEK_ALARM = "peek-end";

async function installRules(
  blocklist: string[],
  peeked: string[],
): Promise<void> {
  const { origins = [] } = await browser.permissions.getAll();
  const existing = await browser.declarativeNetRequest.getDynamicRules();
  await browser.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: existing.map((rule) => rule.id),
    addRules: buildRules(
      blocklist,
      origins,
      browser.runtime.getURL(BLOCKED_PAGE),
      peeked,
    ),
  });
}

async function redirectOpenTabs(blocklist: string[]): Promise<void> {
  const blockedUrl = browser.runtime.getURL(BLOCKED_PAGE);
  const tabs = await browser.tabs.query({});
  for (const tab of tabs) {
    if (tab.id === undefined || !tab.url) continue;
    if (isBlockedUrl(tab.url, blocklist))
      await browser.tabs
        .update(tab.id, {
          url: blockedPageFor(blockedUrl, tab.url, true),
        })
        .catch((error: unknown) => {
          if (
            error instanceof Error &&
            error.message.startsWith("No tab with id")
          )
            return;
          // Browser errors may contain the destination. Keep URLs out of logs.
          console.warn("Plover could not redirect an open tab.");
        });
  }
}

async function enforcedSites(): Promise<string[]> {
  const [{ blocklist }, { plan }, focus] = await Promise.all([
    getSettings(),
    getLocal("plan"),
    getLocal("focus"),
  ]);
  return sitesToBlock(plan, focus.on ? focus.heldSites : [], blocklist);
}

async function holdWhileFocusIsOn(sites: string[]): Promise<void> {
  const focus = await getLocal("focus");
  if (!focus.on || sites.every((site) => focus.heldSites.includes(site)))
    return;
  await setLocal({
    focus: { ...focus, heldSites: holdSites(focus.heldSites, sites) },
  });
}

async function peekedNow(): Promise<string[]> {
  return Object.keys(activePeeks(await getLocal("peeks"), Date.now()));
}

async function armPeekAlarm(peeks: Peeks): Promise<void> {
  const when = nextPeekEnd(peeks);
  if (when === null) await browser.alarms.clear(PEEK_ALARM);
  else await browser.alarms.create(PEEK_ALARM, { when });
}

export async function isBlockingOn(): Promise<boolean> {
  return (await getLocal("focus")).on;
}

export async function setBlocking(on: boolean): Promise<string[]> {
  const blocklist = await enforcedSites();
  if (!on) {
    await setLocal({ peeks: {} });
    await browser.alarms.clear(PEEK_ALARM);
  }
  const peeked = on ? await peekedNow() : [];
  await installRules(on ? blocklist : [], peeked);
  if (on) await redirectOpenTabs(withoutPeeked(blocklist, peeked));
  return on ? blocklist : [];
}

export async function reapplyBlocking(): Promise<void> {
  const blocklist = await enforcedSites();
  await holdWhileFocusIsOn(blocklist);
  const peeked = await peekedNow();
  await installRules(blocklist, peeked);
  await redirectOpenTabs(withoutPeeked(blocklist, peeked));
}

export async function syncBlockingToFocus(): Promise<void> {
  if (await isBlockingOn()) await reapplyBlocking();
  else await setBlocking(false);
}

export async function settlePeeks(): Promise<void> {
  const stored = await getLocal("peeks");
  const peeks = activePeeks(stored, Date.now());
  if (Object.keys(peeks).length !== Object.keys(stored).length) {
    await setLocal({ peeks });
    if (await isBlockingOn()) await reapplyBlocking();
  }
  await armPeekAlarm(peeks);
}

async function blockedDomainsFor(host: string): Promise<string[]> {
  if (!(await isBlockingOn())) return [];
  return peekDomainsFor(host, await enforcedSites());
}

export async function isHostBlocked(host: string): Promise<boolean> {
  return (await blockedDomainsFor(host)).length > 0;
}

export async function peek(host: string, minutes: number): Promise<boolean> {
  const domains = await blockedDomainsFor(host);
  if (!domains.length) return false;
  const now = Date.now();
  const until = now + minutes * 60_000;
  const peeks: Peeks = { ...activePeeks(await getLocal("peeks"), now) };
  for (const domain of domains) peeks[domain] = until;
  const focus = await getLocal("focus");
  // One write, so a worker stopped here cannot open the site without using up the steps.
  await setLocal({
    peeks,
    focus: { ...focus, unlock: null, unlocksUsed: focus.unlocksUsed + 1 },
  });
  await installRules(await enforcedSites(), Object.keys(peeks));
  await armPeekAlarm(peeks);
  return true;
}

export function registerBlockingHandlers(): void {
  onAlarm(PEEK_ALARM, settlePeeks);
}
