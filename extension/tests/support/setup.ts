import { fakeBrowser } from "wxt/testing/fake-browser";

const { local } = fakeBrowser.storage;

// WXT's fake storage throws "not implemented" for getKeys.
Object.assign(local, {
  getKeys: async () => Object.keys(await local.get(null)),
});
