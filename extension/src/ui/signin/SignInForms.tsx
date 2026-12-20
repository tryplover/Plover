import type { FormEvent } from "react";

type Mode = "signIn" | "signUp";

export function EmailInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: string) => void;
}) {
  return (
    <input
      type="email"
      aria-label="Email"
      placeholder="Email"
      autoComplete="email"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      required
    />
  );
}

export function ResetForm({
  email,
  busy,
  onEmail,
  onSubmit,
  onBack,
}: {
  email: string;
  busy: boolean;
  onEmail: (next: string) => void;
  onSubmit: (event: FormEvent) => void;
  onBack: () => void;
}) {
  return (
    <>
      <form onSubmit={onSubmit}>
        <EmailInput value={email} onChange={onEmail} />
        <button type="submit" className="plover-btn-brand" disabled={busy}>
          Send reset link
        </button>
      </form>
      <button type="button" className="plover-btn-text" onClick={onBack}>
        Back to sign in
      </button>
    </>
  );
}

function PasswordInput({
  mode,
  value,
  onChange,
}: {
  mode: Mode;
  value: string;
  onChange: (next: string) => void;
}) {
  return (
    <input
      type="password"
      aria-label="Password"
      placeholder="Password"
      autoComplete={mode === "signIn" ? "current-password" : "new-password"}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      required
    />
  );
}

export function PasswordForm({
  mode,
  action,
  email,
  password,
  busy,
  onEmail,
  onPassword,
  onSubmit,
  onForgot,
}: {
  mode: Mode;
  action: string;
  email: string;
  password: string;
  busy: boolean;
  onEmail: (next: string) => void;
  onPassword: (next: string) => void;
  onSubmit: (event: FormEvent) => void;
  onForgot: () => void;
}) {
  return (
    <form onSubmit={onSubmit}>
      <EmailInput value={email} onChange={onEmail} />
      <PasswordInput mode={mode} value={password} onChange={onPassword} />
      {mode === "signIn" && (
        <button
          type="button"
          className="plover-btn-text signin-forgot"
          onClick={onForgot}
        >
          Forgot password?
        </button>
      )}
      <button type="submit" className="plover-btn-brand" disabled={busy}>
        {action}
      </button>
    </form>
  );
}
