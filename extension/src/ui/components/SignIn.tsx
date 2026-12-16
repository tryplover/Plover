import { useState, type FormEvent } from "react";
import { browser } from "wxt/browser";
import { CONNECT_URL } from "@/shared/links";
import { sendCommand, type CommandResult } from "@/shared/messages";
import "./SignIn.css";

export function SignIn() {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"signIn" | "signUp">("signIn");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function run(action: () => Promise<CommandResult>) {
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

  return (
    <div className="signin">
      <button
        type="button"
        className="plover-btn-brand plover-signin-web"
        onClick={() => void browser.tabs.create({ url: CONNECT_URL })}
      >
        Sign in on tryplover.com
      </button>
      <p className="signin-muted">
        New to Plover? You can create your account there too.
      </p>
      <button
        type="button"
        className="plover-btn-secondary signin-toggle"
        aria-expanded={open}
        aria-controls="signin-fallback"
        onClick={() => setOpen(!open)}
      >
        {open ? "Hide" : "Or sign in here"}
      </button>
      {open && (
        <div id="signin-fallback" className="signin-fallback">
          <button
            type="button"
            className="plover-btn-compact plover-signin-google"
            disabled={busy}
            onClick={() => void run(() => sendCommand({ type: "auth/google" }))}
          >
            Continue with Google
          </button>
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
            <button type="submit" disabled={busy}>
              {mode === "signIn" ? "Sign in" : "Create account"}
            </button>
          </form>
          <button
            type="button"
            className="plover-btn-secondary"
            disabled={busy}
            onClick={() => setMode(mode === "signIn" ? "signUp" : "signIn")}
          >
            {mode === "signIn"
              ? "Create an account"
              : "Have an account? Sign in"}
          </button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
    </div>
  );
}
