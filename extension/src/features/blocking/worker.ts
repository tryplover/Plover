import { browser } from "wxt/browser";
import { isBlockedUrl } from "@/features/blocking/domains";
import {
  activePeeks,
  isPeekMinutes,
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
import { enforcedBlocklist } from "@/features/plan/limits";
import { getLocal, getSettings, setLocal } from "@/shared/storage";
import { onAlarm } from "@/worker/alarms";
import { registerHandler } from "@/worker/controller";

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
  const [{ blocklist }, { plan }] = await Promise.all([
    getSettings(),
    getLocal("plan"),
  ]);
  return enforcedBlocklist(plan, blocklist);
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

export async function setBlocking(on: boolean): Promise<void> {
  const blocklist = await enforcedSites();
  if (!on) {
    await setLocal({ peeks: {} });
    await browser.alarms.clear(PEEK_ALARM);
  }
  const peeked = on ? await peekedNow() : [];
  await installRules(on ? blocklist : [], peeked);
  if (on) await redirectOpenTabs(withoutPeeked(blocklist, peeked));
}

export async function reapplyBlocking(): Promise<void> {
  const blocklist = await enforcedSites();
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

async function peek(host: string, minutes: number): Promise<boolean> {
  if (!(await isBlockingOn())) return false;
  const blocklist = await enforcedSites();
  const domains = peekDomainsFor(host, blocklist);
  if (!domains.length) return false;
  const now = Date.now();
  const until = now + minutes * 60_000;
  const peeks: Peeks = { ...activePeeks(await getLocal("peeks"), now) };
  for (const domain of domains) peeks[domain] = until;
  await setLocal({ peeks });
  await installRules(blocklist, Object.keys(peeks));
  await armPeekAlarm(peeks);
  return true;
}

export function registerBlockingHandlers(): void {
  registerHandler("blocking/peek", async ({ domain, minutes }) => {
    if (typeof domain !== "string" || !isPeekMinutes(minutes))
      return { ok: false, error: "invalid peek" };
    return (await peek(domain, minutes))
      ? { ok: true }
      : { ok: false, error: "site is not blocked" };
  });

  onAlarm(PEEK_ALARM, settlePeeks);
}
