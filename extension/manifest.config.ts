import type { UserManifest } from "wxt";

export const manifest = {
  name: "Plover: Cute Pomodoro Timer, Site Blocker & Focus Buddy",
  short_name: "Plover",
  description:
    "Your cute focus buddy: a little bird that floats on every page with a Pomodoro timer, site blocker and task steps.",
  permissions: [
    "storage",
    "alarms",
    "activeTab",
    "declarativeNetRequest",
    "identity",
    "notifications",
    "scripting",
  ],
  optional_host_permissions: ["<all_urls>"],
  commands: {
    _execute_action: {
      suggested_key: { default: "Alt+Shift+O" },
      description: "Open Plover",
    },
  },
  web_accessible_resources: [
    {
      resources: ["blocked.html", "bird-face-still.png"],
      matches: ["<all_urls>"],
    },
    {
      resources: ["panel.html"],
      matches: ["<all_urls>"],
      use_dynamic_url: true,
    },
    {
      resources: ["content-scripts/content.css"],
      matches: ["<all_urls>"],
      use_dynamic_url: true,
    },
  ],
} satisfies UserManifest;
