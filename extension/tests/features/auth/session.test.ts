import { fakeBrowser } from "wxt/testing/fake-browser";
import { beforeEach, describe, expect, it, vi } from "vitest";

const getSession = vi.hoisted(() => vi.fn());
const createClient = vi.hoisted(() =>
  vi.fn<(url: string, key: string, options: object) => object>(() => ({
    auth: { getSession },
  })),
);
vi.mock("@supabase/supabase-js", () => ({ createClient }));

import { setLocal } from "@/shared/storage";
import { isSignedIn } from "@/features/auth/session";
import { getSupabase, storageAdapter } from "@/features/auth/supabase";

beforeEach(() => {
  fakeBrowser.reset();
  getSession.mockReset();
});

describe("storageAdapter", () => {
  it("round-trips through browser.storage.local", async () => {
    expect(await storageAdapter.getItem("k")).toBeNull();
    await storageAdapter.setItem("k", "v");
    expect(await storageAdapter.getItem("k")).toBe("v");
    expect((await fakeBrowser.storage.local.get("k"))["k"]).toBe("v");
    await storageAdapter.removeItem("k");
    expect(await storageAdapter.getItem("k")).toBeNull();
  });
});

describe("getSupabase", () => {
  it("creates one client lazily with extension-safe options", () => {
    const client = getSupabase();
    expect(getSupabase()).toBe(client);
    expect(createClient).toHaveBeenCalledTimes(1);
    expect(createClient.mock.calls[0]?.[2]).toMatchObject({
      auth: {
        storage: storageAdapter,
        persistSession: true,
        autoRefreshToken: false,
        detectSessionInUrl: false,
        flowType: "pkce",
      },
    });
  });
});

describe("isSignedIn", () => {
  it("is false with no stored session", async () => {
    await setLocal({ needsSignIn: false });
    expect(await isSignedIn()).toBe(false);
  });

  it("is true with a stored session and needsSignIn false, without refreshing", async () => {
    await fakeBrowser.storage.local.set({ "sb-abc-auth-token": "{}" });
    await setLocal({ needsSignIn: false });
    expect(await isSignedIn()).toBe(true);
    expect(getSession).not.toHaveBeenCalled();
  });

  it("is false when needsSignIn is true", async () => {
    await fakeBrowser.storage.local.set({ "sb-abc-auth-token": "{}" });
    expect(await isSignedIn()).toBe(false);
  });
});
