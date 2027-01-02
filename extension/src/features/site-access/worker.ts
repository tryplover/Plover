import { browser } from "wxt/browser";
import type { ScriptPublicPath } from "wxt/utils/inject-script";
import {
  DISMISS_MS,
  buddyMatches,
  uninstallUrl,
} from "@/features/site-access/origins";
import { isBlockingOn, reapplyBlocking } from "@/features/blocking/worker";
import { setLocal } from "@/shared/storage";
import { registerHandler } from "@/worker/controller";
import { enqueue } from "@/worker/queue";

const BUDDY_SCRIPT_ID = "plover-buddy";
const BUDDY_SCRIPT_FILE = "content-scripts/content.js";

export async function syncBuddyScript(): Promise<void> {
  const { origins = [] } = await browser.permissions.getAll();
  await browser.runtime.setUninstallURL(
    uninstallUrl(browser.runtime.getManifest().version, origins),
  );
  const matches = buddyMatches(origins);
  const existing = await browser.scripting.getRegisteredContentScripts({
    ids: [BUDDY_SCRIPT_ID],
  });
  if (matches.length === 0) {
    if (existing.length > 0)
      await browser.scripting.unregisterContentScripts({
        ids: [BUDDY_SCRIPT_ID],
      });
    return;
  }
  const script = {
    id: BUDDY_SCRIPT_ID,
    js: [BUDDY_SCRIPT_FILE],
    matches,
    runAt: "document_idle" as const,
    persistAcrossSessions: true,
  };
  if (existing.length > 0)
    await browser.scripting.updateContentScripts([script]);
  else await browser.scripting.registerContentScripts([script]);
}

async function injectBuddy(origins: string[]): Promise<void> {
  const matches = buddyMatches(origins);
  if (matches.length === 0) return;
  const tabs = await browser.tabs.query({ url: matches });
  // All at once, because a sleeping tab answers only after it wakes.
  await Promise.all(
    tabs.map(({ id }) =>
      id === undefined
        ? undefined
        : browser.scripting
            .executeScript({
              target: { tabId: id },
              files: [BUDDY_SCRIPT_FILE as ScriptPublicPath],
            })
            .catch(() => undefined),
    ),
  );
}

export async function refreshBuddyInOpenTabs(): Promise<void> {
  const { origins = [] } = await browser.permissions.getAll();
  await injectBuddy(origins);
}

async function resync(): Promise<void> {
  await syncBuddyScript();
  if (await isBlockingOn()) await reapplyBlocking();
}

export function registerSiteAccess(): void {
  registerHandler("siteAccess/dismissBanner", async () => {
    await setLocal({ siteBannerDismissedUntil: Date.now() + DISMISS_MS });
    return { ok: true };
  });
  browser.permissions.onAdded.addListener(({ origins }) => {
    if (!origins?.length) return;
    void enqueue(resync).then(() => injectBuddy(origins));
  });
  browser.permissions.onRemoved.addListener(({ origins }) => {
    if (!origins?.length) return;
    void enqueue(resync);
  });
}

export async function openWelcome(): Promise<void> {
  await browser.tabs.create({ url: browser.runtime.getURL("/welcome.html") });
}
