import { Button } from "@/ui/buttons/Button";
import { useState, type ElementType, type FormEvent } from "react";
import { browser } from "wxt/browser";
import { CONNECT_URL } from "@/shared/links";
import { sendCommand, type Command } from "@/shared/messages";
import { TabList } from "@/ui/tabs/TabList";
import { PasswordForm, ResetForm } from "./SignInForms";
import { needsEmailConfirmation } from "./sign-in-result";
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
const RESET_SENT =
  "If an account exists for that email, we sent a reset link. Set a new password there, then sign in here.";

function useMessages() {
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  function clear() {
    setError(null);
    setNotice(null);
  }
  return { error, notice, setError, setNotice, clear };
}

function useAuthRequest() {
  const [busy, setBusy] = useState(false);
  const messages = useMessages();

  async function run(command: Command, okNotice?: string) {
    setBusy(true);
    messages.clear();
    const result = await sendCommand(command);
    setBusy(false);
    if (!result.ok) messages.setError(result.error);
    else if (okNotice) messages.setNotice(okNotice);
    else if (needsEmailConfirmation(result.data))
      messages.setNotice("Check your email to confirm your account.");
  }

  return { busy, run, messages };
}

function useSignInFlow(defaultMode: Mode) {
  const [mode, setMode] = useState<Mode>(defaultMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [resetting, setResetting] = useState(false);
  const { busy, run, messages } = useAuthRequest();

  function setResettingMode(next: boolean) {
    setResetting(next);
    messages.clear();
  }

  return {
    mode,
    email,
    password,
    busy,
    error: messages.error,
    notice: messages.notice,
    resetting,
    setEmail,
    setPassword,
    setResettingMode,
    pickMode(next: Mode) {
      setMode(next);
      setResettingMode(false);
    },
    submitPassword(event: FormEvent) {
      event.preventDefault();
      void run({ type: "auth/password", mode, email, password });
    },
    submitReset(event: FormEvent) {
      event.preventDefault();
      void run({ type: "auth/resetPassword", email }, RESET_SENT);
    },
    signInWithGoogle: () => void run({ type: "auth/google" }),
  };
}

const MODE_ITEMS = MODES.map((mode) => ({
  value: mode,
  label: COPY[mode].action,
}));

function ModeTabs({
  mode,
  onPick,
}: {
  mode: Mode;
  onPick: (next: Mode) => void;
}) {
  return (
    <TabList
      items={MODE_ITEMS}
      value={mode}
      onChange={onPick}
      label="Account"
      className="signin-switch"
      tabClassName="signin-tab"
    />
  );
}

function Intro({
  Heading,
  resetting,
  mode,
  signUpTitle,
}: {
  Heading: ElementType;
  resetting: boolean;
  mode: Mode;
  signUpTitle?: string;
}) {
  const copy = COPY[mode];
  const title = mode === "signUp" ? signUpTitle : undefined;
  return (
    <div className="signin-intro">
      <Heading className="plover-heading signin-title" tabIndex={-1}>
        {resetting ? "Reset your password" : (title ?? copy.title)}
      </Heading>
      <p className="signin-muted">
        {resetting ? "I'll email you a link to set a new one." : copy.body}
      </p>
    </div>
  );
}

function WebsiteLink() {
  return (
    <p className="signin-web">
      Prefer the website?{" "}
      <Button
        variant="text"
        onClick={() => void browser.tabs.create({ url: CONNECT_URL })}
      >
        Continue on tryplover.com
      </Button>
    </p>
  );
}

type SignInFlow = ReturnType<typeof useSignInFlow>;

function SignInBody({ flow }: { flow: SignInFlow }) {
  if (flow.resetting)
    return (
      <ResetForm
        email={flow.email}
        busy={flow.busy}
        onEmail={flow.setEmail}
        onSubmit={flow.submitReset}
        onBack={() => flow.setResettingMode(false)}
      />
    );
  return (
    <>
      <Button
        variant="secondary"
        className="plover-signin-google"
        disabled={flow.busy}
        onClick={flow.signInWithGoogle}
      >
        Continue with Google
      </Button>
      <p className="signin-or" aria-hidden="true">
        or
      </p>
      <PasswordForm
        mode={flow.mode}
        action={COPY[flow.mode].action}
        email={flow.email}
        password={flow.password}
        busy={flow.busy}
        onEmail={flow.setEmail}
        onPassword={flow.setPassword}
        onSubmit={flow.submitPassword}
        onForgot={() => flow.setResettingMode(true)}
      />
    </>
  );
}

export function SignIn({
  defaultMode = "signIn",
  intro = true,
  signUpNote,
  signUpTitle,
  Heading = "h2",
}: {
  defaultMode?: Mode;
  intro?: boolean;
  signUpNote?: string;
  signUpTitle?: string;
  Heading?: ElementType;
}) {
  const flow = useSignInFlow(defaultMode);

  return (
    <div className="signin">
      <ModeTabs mode={flow.mode} onPick={flow.pickMode} />
      {intro && (
        <Intro
          Heading={Heading}
          resetting={flow.resetting}
          mode={flow.mode}
          signUpTitle={signUpTitle}
        />
      )}
      <SignInBody flow={flow} />
      {flow.mode === "signUp" && !flow.resetting && signUpNote && (
        <p className="signin-muted">{signUpNote}</p>
      )}
      {flow.error && <p role="alert">{flow.error}</p>}
      {flow.notice && <p role="status">{flow.notice}</p>}
      <WebsiteLink />
    </div>
  );
}
