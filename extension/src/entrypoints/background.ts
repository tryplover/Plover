import { registerStopwatchHandlers } from "@/features/stopwatch/worker";
import { registerPresetHandlers } from "@/features/preset/worker";
import { browser } from "wxt/browser";
import { isCommand } from "@/shared/messages";
import {
  isTrustedWebsiteSender,
  parseExternalMessage,
} from "@/features/auth/handoff";
import { getLocal } from "@/shared/storage";
import { registerAuthHandlers } from "@/features/auth/worker";
import { registerCalendarHandlers } from "@/features/calendar/worker";
import { registerBuddyHandlers } from "@/features/buddy/worker";
import {
  openWelcome,
  refreshBuddyInOpenTabs,
  registerSiteAccess,
} from "@/features/site-access/worker";
import { registerBadge } from "@/features/timer/badge";
import { registerFocusHandlers } from "@/features/focus/worker";
import { registerPlanHandlers } from "@/features/plan/worker";
import { registerBlockingHandlers } from "@/features/blocking/worker";
import { registerUnlockHandlers } from "@/features/unlock/worker";
import { dispatch } from "@/worker/controller";
import { commandAllowedFrom } from "@/worker/sender";
import { registerStatePort } from "@/worker/state-port";
import { registerTaskHandlers } from "@/features/tasks/worker";
import { recordUsage, registerUsageHandlers } from "@/features/usage/worker";
import { reconcile } from "@/worker/reconcile";
import {
  notifyCheckIn,
  onTimerEvent,
  registerTimerHandlers,
} from "@/features/timer/worker";

function registerAllHandlers() {
  registerStatePort();
  registerTimerHandlers();
  registerPresetHandlers();
  registerStopwatchHandlers();
  registerTaskHandlers();
  registerFocusHandlers();
  registerBlockingHandlers();
  registerUnlockHandlers();
  registerAuthHandlers();
  registerCalendarHandlers();
  registerPlanHandlers();
  registerSiteAccess();
  registerBuddyHandlers();
  registerBadge();
  registerUsageHandlers();
}

function registerLifecycleListeners() {
  browser.runtime.onStartup.addListener(() => void reconcile());
  browser.runtime.onInstalled.addListener(({ reason, previousVersion }) => {
    const ready = reconcile();
    if (reason === "install") {
      void recordUsage("installed", {});
      void openWelcome();
    } else if (reason === "update") {
      // Birds left by the old version can no longer reach the extension.
      void ready.then(refreshBuddyInOpenTabs);
      void recordUsage("updated", { from: previousVersion ?? "unknown" });
    }
  });
}

function registerCommandListener() {
  browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!isCommand(message)) return false;
    if (
      !commandAllowedFrom(
        message,
        sender,
        browser.runtime.id,
        browser.runtime.getURL("/"),
      )
    ) {
      sendResponse({ ok: false, error: "Not allowed from this page" });
      return true;
    }
    void dispatch(message).then(sendResponse);
    return true;
  });
}

function registerWebsiteListener() {
  browser.runtime.onMessageExternal.addListener(
    (message, sender, sendResponse) => {
      if (!isTrustedWebsiteSender(sender, import.meta.env.DEV)) return false;
      const parsed = parseExternalMessage(message);
      if (!parsed) return false;
      if (parsed.type === "ping") {
        void (async () =>
          sendResponse({
            ok: true,
            signedIn: !(await getLocal("needsSignIn")),
            version: browser.runtime.getManifest().version,
          }))();
      } else {
        void dispatch({
          type: "auth/handoff",
          tokenHash: parsed.tokenHash,
        }).then(sendResponse);
      }
      return true;
    },
  );
}

export default defineBackground(() => {
  browser.storage.local
    .setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" })
    .catch((error: unknown) => console.error("setAccessLevel failed", error));
  registerAllHandlers();

  onTimerEvent(async (event) => {
    if (event.type !== "work-block-completed") return;
    await notifyCheckIn();
  });

  registerLifecycleListeners();
  registerCommandListener();
  registerWebsiteListener();
});
