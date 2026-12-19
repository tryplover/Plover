import {
  useState,
  type ElementType,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { browser } from "wxt/browser";
import { CONNECT_URL } from "@/shared/links";
import { sendCommand, type CommandResult } from "@/shared/messages";
import { tabKeyTarget } from "@/ui/tab-keys";
import "./SignIn.css";

type Mode = "signIn" | "signUp";

const COPY: Record<Mode, { title: string; body: string; action: string }> = {
  signUp: {
    title: "Hi, I'm Plover",
    body: "Make a free account so I can keep your tasks and settings safe.",
    action: "Create account",
  },
  signIn: {
    title: "Welcome back",
    body: "Sign in to pick up where you left off.",
    action: "Sign in",
  },
};

const MODES: Mode[] = ["signUp", "signIn"];

export function SignIn({
  defaultMode = "signIn",
  intro = true,
  Heading = "h2",
}: {
  defaultMode?: Mode;
  intro?: boolean;
  Heading?: ElementType;
}) {
  const [mode, setMode] = useState<Mode>(defaultMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);
  const copy = COPY[mode];

  async function run(action: () => Promise<CommandResult>, okNotice?: string) {
    setBusy(true);
    setError(null);
    setNotice(null);
    let result: CommandResult;
    try {
      result = await action();
    } catch (e) {
      result = { ok: false, error: e instanceof Error ? e.message : String(e) };
    } finally {
      setBusy(false);
    }
    if (!result.ok) {
      setError(result.error);
      return;
    }
    if (okNotice) {
      setNotice(okNotice);
      return;
    }
    const data = result.data as { confirmEmail?: boolean } | undefined;
    if (data?.confirmEmail)
      setNotice("Check your email to confirm your account.");
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void run(() =>
      sendCommand({ type: "auth/password", mode, email, password }),
    );
  }

  function onReset(e: FormEvent) {
    e.preventDefault();
    void run(
      () => sendCommand({ type: "auth/resetPassword", email }),
      "If an account exists for that email, we sent a reset link. Set a new password there, then sign in here.",
    );
  }

  function backToSignIn() {
    setResetting(false);
    setError(null);
    setNotice(null);
  }

  function pick(next: Mode) {
    setMode(next);
    setResetting(false);
    setError(null);
    setNotice(null);
  }

  function onTabKey(e: KeyboardEvent<HTMLButtonElement>) {
    const next = tabKeyTarget(e.key, MODES.indexOf(mode), MODES.length);
    const target = next === null ? undefined : MODES[next];
    if (!target) return;
    e.preventDefault();
    pick(target);
    const tabs = e.currentTarget.parentElement?.children;
    (tabs?.[next ?? 0] as HTMLElement | undefined)?.focus();
  }

  return (
    <div className="signin">
      <div className="signin-switch" role="tablist" aria-label="Account">
        {MODES.map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            tabIndex={mode === m ? 0 : -1}
            className="signin-tab"
            onClick={() => pick(m)}
            onKeyDown={onTabKey}
          >
            {COPY[m].action}
          </button>
        ))}
      </div>
      {intro && (
        <div className="signin-intro">
          <Heading className="plover-heading signin-title" tabIndex={-1}>
            {resetting ? "Reset your password" : copy.title}
          </Heading>
          <p className="signin-muted">
            {resetting ? "I'll email you a link to set a new one." : copy.body}
          </p>
        </div>
      )}
      {resetting ? (
        <>
          <form onSubmit={onReset}>
            <input
              type="email"
              aria-label="Email"
              placeholder="Email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <button type="submit" className="plover-btn-brand" disabled={busy}>
              Send reset link
            </button>
          </form>
          <button
            type="button"
            className="plover-btn-text"
            onClick={backToSignIn}
          >
            Back to sign in
          </button>
        </>
      ) : (
        <>
          <button
            type="button"
            className="plover-btn-secondary plover-signin-google"
            disabled={busy}
            onClick={() => void run(() => sendCommand({ type: "auth/google" }))}
          >
            Continue with Google
          </button>
          <p className="signin-or" aria-hidden="true">
            or
          </p>
          <form onSubmit={onSubmit}>
            <input
              type="email"
              aria-label="Email"
              placeholder="Email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <input
              type="password"
              aria-label="Password"
              placeholder="Password"
              autoComplete={
                mode === "signIn" ? "current-password" : "new-password"
              }
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            {mode === "signIn" && (
              <button
                type="button"
                className="plover-btn-text signin-forgot"
                onClick={() => {
                  setResetting(true);
                  setError(null);
                  setNotice(null);
                }}
              >
                Forgot password?
              </button>
            )}
            <button type="submit" className="plover-btn-brand" disabled={busy}>
              {copy.action}
            </button>
          </form>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      <p className="signin-web">
        Prefer the website?{" "}
        <button
          type="button"
          className="plover-btn-text"
          onClick={() => void browser.tabs.create({ url: CONNECT_URL })}
        >
          Continue on tryplover.com
        </button>
      </p>
    </div>
  );
}
