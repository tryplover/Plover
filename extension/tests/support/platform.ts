import { fakeBrowser } from "wxt/testing/fake-browser";

type PlatformStubs = Record<string, unknown>;

export function stubBrowserApis(stubs: PlatformStubs): void {
  Object.assign(fakeBrowser, stubs);
}

export function stubTabsQuery(query: unknown): void {
  Object.assign(fakeBrowser.tabs, { query });
}
