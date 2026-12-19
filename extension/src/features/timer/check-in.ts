import { browser } from "wxt/browser";
import { isBuddyVisible } from "@/features/buddy/visibility";
import { CHECKIN_NOTIFICATION } from "@/features/timer/transition";
import { getLocal, getSettings } from "@/shared/storage";

export async function notifyCheckIn(): Promise<void> {
  if (!(await getLocal("transient")).checkInPending) return;
  const [tab] = await browser.tabs.query({
    active: true,
    lastFocusedWindow: true,
  });
  if (isBuddyVisible(tab?.url, await getSettings())) return;
  await browser.notifications.create(CHECKIN_NOTIFICATION, {
    type: "basic",
    iconUrl: browser.runtime.getURL("/icon/128.png"),
    title: "Which step did you finish?",
    message: "Open Plover to check in.",
  });
}

async function openCheckIn(): Promise<void> {
  try {
    await browser.action.openPopup();
  } catch {
    await browser.runtime.openOptionsPage();
  }
}

export function registerCheckInNotificationClick(): void {
  browser.notifications.onClicked.addListener((id) => {
    if (id !== CHECKIN_NOTIFICATION) return;
    void browser.notifications.clear(CHECKIN_NOTIFICATION);
    void openCheckIn();
  });
}
