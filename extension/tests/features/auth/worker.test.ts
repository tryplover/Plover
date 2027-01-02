import { createHash } from "node:crypto";
import { fakeBrowser } from "wxt/testing/fake-browser";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sb = vi.hoisted(() => ({
  signInWithIdToken: vi.fn(),
  signInWithPassword: vi.fn(),
  signUp: vi.fn(),
  resend: vi.fn(),
  signOut: vi.fn(),
  verifyOtp: vi.fn(),
  getSession: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  maybeSingle: vi.fn(),
}));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => {
    const query = {
      select: () => query,
      eq: () => query,
      abortSignal: () => query,
      maybeSingle: sb.maybeSingle,
    };
    return { auth: sb, from: () => query };
  },
}));

import type { Command } from "@/shared/messages";
import { registerAuthHandlers } from "@/features/auth/worker";
import { dispatch } from "@/worker/controller";
import { enqueue } from "@/worker/queue";
import { registerTimerHandlers } from "@/features/timer/worker";
import { getLocal, setLocal } from "@/shared/storage";
import { makeTask } from "../../support/factories";

const REDIRECT = "https://abc.chromiumapp.org/";
const launchWebAuthFlow = vi.fn();

async function signedIn(on: boolean) {
  await fakeBrowser.storage.local.remove("sb-x-auth-token");
  if (on) await fakeBrowser.storage.local.set({ "sb-x-auth-token": "{}" });
  await setLocal({ needsSignIn: !on });
}

beforeEach(async () => {
  fakeBrowser.reset();
  vi.useFakeTimers({ toFake: ["Date", "setTimeout"] });
  vi.setSystemTime(1_700_000_000_000);
  Object.values(sb).forEach((mock) => mock.mockReset());
  launchWebAuthFlow.mockReset();
  Object.assign(fakeBrowser.identity, {
    launchWebAuthFlow,
    getRedirectURL: () => REDIRECT,
  });
  registerAuthHandlers();
  registerTimerHandlers();
  await signedIn(false);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("auth/google", () => {
  function nonceFromAuthUrl(): string {
    const url = new URL(launchWebAuthFlow.mock.calls[0]?.[0].url as string);
    return url.searchParams.get("nonce") ?? "";
  }

  it("signs in with the Google id_token and clears needsSignIn", async () => {
    await setLocal({ needsSignIn: true });
    sb.signInWithIdToken.mockResolvedValue({ error: null });
    launchWebAuthFlow.mockResolvedValue(`${REDIRECT}#id_token=ID_TOKEN`);

    const result = await dispatch({ type: "auth/google" });

    expect(result).toEqual({ ok: true });
    expect(launchWebAuthFlow).toHaveBeenCalledWith({
      url: expect.stringContaining(
        "https://accounts.google.com/o/oauth2/v2/auth?",
      ),
      interactive: true,
    });
    const url = new URL(launchWebAuthFlow.mock.calls[0]?.[0].url as string);
    expect(url.searchParams.get("response_type")).toBe("id_token");
    expect(url.searchParams.get("redirect_uri")).toBe(REDIRECT);
    const args = sb.signInWithIdToken.mock.calls[0]?.[0];
    expect(args).toMatchObject({ provider: "google", token: "ID_TOKEN" });
    expect(
      createHash("sha256")
        .update(args?.nonce ?? "")
        .digest("hex"),
    ).toBe(nonceFromAuthUrl());
    expect(await getLocal("needsSignIn")).toBe(false);
  });

  it("fails when the user closes the window (launchWebAuthFlow rejects)", async () => {
    await setLocal({ needsSignIn: true });
    launchWebAuthFlow.mockRejectedValue(new Error("user closed window"));
    expect(await dispatch({ type: "auth/google" })).toEqual({
      ok: false,
      error: "Sign-in was cancelled",
    });
    expect(sb.signInWithIdToken).not.toHaveBeenCalled();
    expect(await getLocal("needsSignIn")).toBe(true);
  });

  it("fails when the flow returns nothing", async () => {
    launchWebAuthFlow.mockResolvedValue(undefined);
    expect(await dispatch({ type: "auth/google" })).toEqual({
      ok: false,
      error: "Sign-in was cancelled",
    });
    expect(sb.signInWithIdToken).not.toHaveBeenCalled();
  });

  it("surfaces Google's error_description when the redirect carries one", async () => {
    launchWebAuthFlow.mockResolvedValue(
      `${REDIRECT}#error=server_error&error_description=Provider+misconfigured`,
    );
    expect(await dispatch({ type: "auth/google" })).toEqual({
      ok: false,
      error: "Provider misconfigured",
    });
    expect(sb.signInWithIdToken).not.toHaveBeenCalled();
  });

  it("does not block the queue while the interactive flow is pending", async () => {
    await signedIn(true);
    await dispatch({ type: "timer/start" });
    const before = await getLocal("timer");
    let finish: (v: string) => void = () => undefined;
    launchWebAuthFlow.mockReturnValue(
      new Promise<string>((resolve) => {
        finish = resolve;
      }),
    );
    sb.signInWithIdToken.mockResolvedValue({ error: null });
    const pending = dispatch({ type: "auth/google" });
    await vi.waitFor(() => expect(launchWebAuthFlow).toHaveBeenCalled());

    vi.setSystemTime(before.phaseEndsAt + 1);
    await fakeBrowser.alarms.onAlarm.trigger({
      name: "timer-phase",
      scheduledTime: before.phaseEndsAt,
      persistAcrossSessions: false,
    });
    expect((await getLocal("timer")).phase).not.toBe("work");

    finish(`${REDIRECT}#id_token=ID_TOKEN`);
    expect((await pending).ok).toBe(true);
  });

  it("surfaces signInWithIdToken errors", async () => {
    launchWebAuthFlow.mockResolvedValue(`${REDIRECT}#id_token=ID_TOKEN`);
    sb.signInWithIdToken.mockResolvedValue({
      error: { message: "Unacceptable audience" },
    });
    expect(await dispatch({ type: "auth/google" })).toEqual({
      ok: false,
      error: "Unacceptable audience",
    });
    expect(await getLocal("needsSignIn")).toBe(true);
  });
});

describe("auth/password", () => {
  it("signIn maps to signInWithPassword and clears needsSignIn", async () => {
    await setLocal({ needsSignIn: true });
    sb.signInWithPassword.mockResolvedValue({ error: null });
    const result = await dispatch({
      type: "auth/password",
      mode: "signIn",
      email: "a@b.co",
      password: "pw",
    });
    expect(result.ok).toBe(true);
    expect(sb.signInWithPassword).toHaveBeenCalledWith({
      email: "a@b.co",
      password: "pw",
    });
    expect(await getLocal("needsSignIn")).toBe(false);
  });

  it("signIn error is returned", async () => {
    sb.signInWithPassword.mockResolvedValue({
      error: { message: "Invalid login credentials" },
    });
    expect(
      await dispatch({
        type: "auth/password",
        mode: "signIn",
        email: "a@b.co",
        password: "x",
      }),
    ).toEqual({ ok: false, error: "Invalid login credentials" });
  });

  it("signUp with a session is signed in", async () => {
    sb.signUp.mockResolvedValue({
      data: { session: { access_token: "t" } },
      error: null,
    });
    const result = await dispatch({
      type: "auth/password",
      mode: "signUp",
      email: "a@b.co",
      password: "pw",
    });
    expect(sb.signUp).toHaveBeenCalledWith({ email: "a@b.co", password: "pw" });
    expect(result).toEqual({ ok: true });
    expect(await getLocal("needsSignIn")).toBe(false);
  });

  it("signUp without a session asks to confirm email", async () => {
    await setLocal({ needsSignIn: true });
    sb.signUp.mockResolvedValue({ data: { session: null }, error: null });
    const result = await dispatch({
      type: "auth/password",
      mode: "signUp",
      email: "a@b.co",
      password: "pw",
    });
    expect(result).toEqual({ ok: true, data: { confirmEmail: true } });
    expect(await getLocal("needsSignIn")).toBe(true);
  });
});

describe("auth/handoff", () => {
  it("verifies the token hash as a magiclink and clears needsSignIn", async () => {
    await setLocal({ needsSignIn: true });
    sb.verifyOtp.mockResolvedValue({ error: null });
    const result = await dispatch({
      type: "auth/handoff",
      tokenHash: "abc_-1",
    });
    expect(result).toEqual({ ok: true });
    expect(sb.verifyOtp).toHaveBeenCalledWith({
      token_hash: "abc_-1",
      type: "magiclink",
    });
    expect(await getLocal("needsSignIn")).toBe(false);
  });

  it("returns the error and stays signed out", async () => {
    await setLocal({ needsSignIn: true });
    sb.verifyOtp.mockResolvedValue({ error: { message: "Token has expired" } });
    const result = await dispatch({ type: "auth/handoff", tokenHash: "abc" });
    expect(result).toEqual({ ok: false, error: "Token has expired" });
    expect(await getLocal("needsSignIn")).toBe(true);
  });
});

describe("plan on sign-in and sign-out", () => {
  it("refreshes the plan after signing in", async () => {
    sb.verifyOtp.mockResolvedValue({ error: null });
    sb.getSession.mockResolvedValue({
      data: { session: { user: { id: "u" } } },
      error: null,
    });
    sb.maybeSingle.mockResolvedValue({ data: { plan: "paid" }, error: null });
    await fakeBrowser.storage.local.set({ "sb-x-auth-token": "{}" });
    await dispatch({ type: "auth/handoff", tokenHash: "abc" });
    expect((await getLocal("plan")).plan).toBe("paid");
  });

  it("signing out drops to free", async () => {
    await signedIn(true);
    await setLocal({ plan: { plan: "paid", checkedAt: 1, trialEndsAt: null } });
    sb.signOut.mockResolvedValue({ error: null });
    await dispatch({ type: "auth/signOut" });
    expect((await getLocal("plan")).plan).toBe("free");
  });
});

describe("auth/signOut", () => {
  it("signs out and leaves a running timer alone", async () => {
    await signedIn(true);
    await dispatch({ type: "timer/start" });
    sb.signOut.mockResolvedValue({ error: null });
    const result = await dispatch({ type: "auth/signOut" });
    expect(result.ok).toBe(true);
    expect(sb.signOut).toHaveBeenCalled();
    expect((await getLocal("timer")).phase).toBe("work");
    expect(await getLocal("needsSignIn")).toBe(true);
  });

  it("clears the local session and succeeds even if supabase signOut throws", async () => {
    await signedIn(true);
    sb.signOut.mockRejectedValue(new Error("offline"));
    const result = await dispatch({ type: "auth/signOut" });
    expect(result.ok).toBe(true);
    expect(await getLocal("needsSignIn")).toBe(true);
    expect(
      (await fakeBrowser.storage.local.get("sb-x-auth-token"))[
        "sb-x-auth-token"
      ],
    ).toBeUndefined();
  });
});

describe("sign-in gate", () => {
  it("blocks timer/start when signed out", async () => {
    const result = await dispatch({ type: "timer/start" });
    expect(result).toEqual({ ok: false, error: "Sign in first." });
    expect((await getLocal("timer")).phase).toBe("idle");
  });

  it("lets timer/stop through when signed out so a running session ends", async () => {
    await signedIn(true);
    await dispatch({ type: "timer/start" });
    await signedIn(false);
    const result = await dispatch({ type: "timer/stop" });
    expect(result.ok).toBe(true);
    expect((await getLocal("timer")).phase).toBe("idle");
  });

  it("lets pause/resume/skip through when signed out", async () => {
    await signedIn(true);
    await dispatch({ type: "timer/start" });
    await signedIn(false);
    expect((await dispatch({ type: "timer/pause" })).ok).toBe(true);
    expect((await dispatch({ type: "timer/resume" })).ok).toBe(true);
  });

  const GATED_WHILE_SIGNED_OUT: Command[] = [
    { type: "focus/set", on: true },
    { type: "task/save", task: makeTask({ id: "t" }) },
    { type: "calendar/connect" },
  ];

  it.each(GATED_WHILE_SIGNED_OUT)(
    "blocks $type when signed out",
    async (cmd) => {
      await setLocal({ needsSignIn: false });
      expect(await dispatch(cmd)).toEqual({
        ok: false,
        error: "Sign in first.",
      });
      expect(await getLocal("needsSignIn")).toBe(true);
    },
  );

  it("lets focus/set off through when signed out", async () => {
    await setLocal({ needsSignIn: false });
    expect(await dispatch({ type: "focus/set", on: false })).not.toEqual({
      ok: false,
      error: "Sign in first.",
    });
    expect(await getLocal("needsSignIn")).toBe(false);
  });

  it("allows timer/start with a stored session even if refresh would fail", async () => {
    await signedIn(true);
    sb.getSession.mockRejectedValue(new Error("offline"));
    expect((await dispatch({ type: "timer/start" })).ok).toBe(true);
  });

  it("refuses when a session is stored but needsSignIn is true", async () => {
    await signedIn(true);
    await setLocal({ needsSignIn: true });
    expect((await dispatch({ type: "timer/start" })).ok).toBe(false);
  });

  it("serializes needsSignIn write behind in-flight queued work for unqueued gated commands", async () => {
    let release!: () => void;
    let entered!: () => void;
    const ready = new Promise<void>((resolve) => {
      entered = resolve;
    });
    const inFlight = enqueue(async () => {
      entered();
      await new Promise<void>((resolve) => {
        release = resolve;
      });
      await setLocal({ needsSignIn: false });
    });
    await ready;

    let settled = false;
    const pending = dispatch({ type: "calendar/connect" }).then((result) => {
      settled = true;
      return result;
    });

    try {
      await vi.advanceTimersByTimeAsync(0);
      expect(settled).toBe(false);
    } finally {
      release();
    }
    const [, outcome] = await Promise.all([inFlight, pending]);
    expect(outcome).toEqual({ ok: false, error: "Sign in first." });
    expect(await getLocal("needsSignIn")).toBe(true);
  });
});

describe("auth network calls run outside the queue", () => {
  async function queueStillMoves() {
    await signedIn(true);
    await dispatch({ type: "timer/start" });
    expect((await dispatch({ type: "timer/pause" })).ok).toBe(true);
  }

  it("auth/password does not hold the queue while supabase is pending", async () => {
    let finish: (v: { error: null }) => void = () => undefined;
    sb.signInWithPassword.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const pending = dispatch({
      type: "auth/password",
      mode: "signIn",
      email: "a@b.co",
      password: "pw",
    });
    await vi.waitFor(() => expect(sb.signInWithPassword).toHaveBeenCalled());
    await queueStillMoves();
    finish({ error: null });
    expect((await pending).ok).toBe(true);
    expect(await getLocal("needsSignIn")).toBe(false);
  });

  it("auth/signOut does not hold the queue while supabase is pending", async () => {
    let finish: (v: { error: null }) => void = () => undefined;
    sb.signOut.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    await signedIn(true);
    const pending = dispatch({ type: "auth/signOut" });
    await vi.waitFor(() => expect(sb.signOut).toHaveBeenCalled());
    await dispatch({ type: "timer/start" });
    expect((await dispatch({ type: "timer/pause" })).ok).toBe(true);
    finish({ error: null });
    expect((await pending).ok).toBe(true);
    expect(await getLocal("needsSignIn")).toBe(true);
  });
});

describe("auth/resetPassword", () => {
  it("requests a reset link while signed out and keeps needsSignIn", async () => {
    sb.resetPasswordForEmail.mockResolvedValue({ error: null });
    const result = await dispatch({
      type: "auth/resetPassword",
      email: "a@b.co",
    });
    expect(result).toEqual({ ok: true });
    expect(sb.resetPasswordForEmail).toHaveBeenCalledWith("a@b.co", {
      redirectTo: "https://tryplover.com/reset-password",
    });
    expect(await getLocal("needsSignIn")).toBe(true);
  });

  it("returns a supabase error", async () => {
    sb.resetPasswordForEmail.mockResolvedValue({
      error: { message: "rate limited" },
    });
    expect(
      await dispatch({ type: "auth/resetPassword", email: "a@b.co" }),
    ).toEqual({ ok: false, error: "rate limited" });
  });
});

describe("auth/resendConfirmation", () => {
  it("resends only the signup email without starting a session", async () => {
    sb.resend.mockResolvedValue({ error: null });
    const result = await dispatch({
      type: "auth/resendConfirmation",
      email: "a@b.co",
    });

    expect(result).toEqual({ ok: true });
    expect(sb.resend).toHaveBeenCalledWith({ type: "signup", email: "a@b.co" });
    expect(sb.signUp).not.toHaveBeenCalled();
    expect(await getLocal("needsSignIn")).toBe(true);
  });

  it("reports resend failures and stays signed out", async () => {
    sb.resend.mockResolvedValue({ error: { message: "rate limited" } });
    const result = await dispatch({
      type: "auth/resendConfirmation",
      email: "a@b.co",
    });

    expect(result).toEqual({ ok: false, error: "rate limited" });
    expect(await getLocal("needsSignIn")).toBe(true);
  });
});
