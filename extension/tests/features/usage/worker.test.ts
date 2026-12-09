import { fakeBrowser } from "wxt/testing/fake-browser";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

const sb = vi.hoisted(() => ({ upsert: vi.fn() }));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ from: () => ({ upsert: sb.upsert }) }),
}));

import { dispatch, registerHandler } from "@/worker/controller";
import {
  flushUsage,
  recordUsage,
  registerUsageHandlers,
} from "@/features/usage/worker";
import { getLocal, setLocal, updateSettings } from "@/shared/storage";
import { enqueue } from "@/worker/queue";

const T0 = 1_700_000_000_000;

async function signedIn(on: boolean) {
  await fakeBrowser.storage.local.remove("sb-x-auth-token");
  if (on) await fakeBrowser.storage.local.set({ "sb-x-auth-token": "{}" });
  await setLocal({ needsSignIn: !on });
}

async function settle() {
  await enqueue(async () => undefined);
  await new Promise((r) => setTimeout(r, 0));
  await enqueue(async () => undefined);
}

const names = async () => (await getLocal("usage")).outbox.map((e) => e.event);

beforeAll(() => {
  registerUsageHandlers();
  registerHandler("calendar/disconnect", async () => ({ ok: true }));
});

beforeEach(async () => {
  fakeBrowser.reset();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(T0);
  sb.upsert.mockReset().mockResolvedValue({ error: null });
  Object.assign(fakeBrowser.runtime, {
    getManifest: () => ({ version: "1.2.3" }),
  });
  await signedIn(false);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("recording", () => {
  it("records when sharing is on and not when it is off", async () => {
    await recordUsage("installed", {});
    expect(await names()).toEqual(["installed"]);
    await updateSettings({ shareUsage: false });
    await recordUsage("updated", { from: "1" });
    expect(await names()).toEqual(["installed"]);
  });

  it("records mapped commands", async () => {
    await dispatch({ type: "calendar/disconnect" });
    await settle();
    expect(await names()).toEqual(["calendar_disconnected"]);
  });

  it("records opened at most once per surface per window", async () => {
    await dispatch({ type: "usage/opened", surface: "popup" });
    await dispatch({ type: "usage/opened", surface: "popup" });
    await dispatch({ type: "usage/opened", surface: "options" });
    const outbox = (await getLocal("usage")).outbox;
    expect(outbox.map((e) => e.props)).toEqual([
      { surface: "popup" },
      { surface: "options" },
    ]);
  });

  it("does not record opened when sharing is off", async () => {
    await updateSettings({ shareUsage: false });
    await dispatch({ type: "usage/opened", surface: "popup" });
    expect(await names()).toEqual([]);
  });
});

describe("flushUsage", () => {
  it("sends rows and removes them on success", async () => {
    await signedIn(true);
    await recordUsage("a", {});
    await recordUsage("b", { x: 1 });
    await flushUsage();
    expect(sb.upsert).toHaveBeenCalledTimes(1);
    const [rows, opts] = sb.upsert.mock.calls[0] as [
      { event: string }[],
      unknown,
    ];
    expect(rows.map((r) => r.event)).toEqual(["a", "b"]);
    expect(opts).toEqual({ onConflict: "client_id", ignoreDuplicates: true });
    expect(await names()).toEqual([]);
  });

  it("keeps rows on error", async () => {
    await signedIn(true);
    await recordUsage("a", {});
    sb.upsert.mockResolvedValue({ error: { message: "nope" } });
    await flushUsage();
    expect(await names()).toEqual(["a"]);
    sb.upsert.mockRejectedValue(new Error("offline"));
    await flushUsage();
    expect(await names()).toEqual(["a"]);
  });

  it("skips when signed out", async () => {
    await recordUsage("a", {});
    await flushUsage();
    expect(sb.upsert).not.toHaveBeenCalled();
    expect(await names()).toEqual(["a"]);
  });

  it("skips when sharing is off", async () => {
    await signedIn(true);
    await recordUsage("a", {});
    await updateSettings({ shareUsage: false });
    await flushUsage();
    expect(sb.upsert).not.toHaveBeenCalled();
  });
});

describe("opt-out", () => {
  it("clears the outbox when sharing is turned off", async () => {
    registerUsageHandlers();
    await recordUsage("a", {});
    await updateSettings({ shareUsage: false });
    await settle();
    expect(await names()).toEqual([]);
  });
});
