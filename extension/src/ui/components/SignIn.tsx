import {
  useState,
  type ElementType,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { browser } from "wxt/browser";
import { CONNECT_URL } from "@/shared/links";
import { sendCommand, type Command } from "@/shared/messages";
import { tabKeyTarget } from "@/ui/tab-keys";
import { CheckEmail } from "./CheckEmail";
import { PasswordForm, ResetForm } from "./SignInForms";
import { needsEmailConfirmation } from "./sign-in-result";
import "./SignIn.css";

type Step = "password" | "reset" | "confirm";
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

function useAuthRequest(onConfirmation: (email: string) => void) {
  const [busy, setBusy] = useState(false);
  const messages = useMessages();

  async function run(command: Command, okNotice?: string) {
    setBusy(true);
    messages.clear();
    const result = await sendCommand(command);
    setBusy(false);
    if (!result.ok) messages.setError(result.error);
    else if (okNotice) messages.setNotice(okNotice);
    else if (
      command.type === "auth/password" &&
      needsEmailConfirmation(result.data)
    )
      onConfirmation(command.email);
  }

  return { busy, run, messages };
}

function useSignInFlow(defaultMode: Mode) {
  const [mode, setMode] = useState<Mode>(defaultMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [step, setStep] = useState<Step>("password");
  const { busy, run, messages } = useAuthRequest((submittedEmail) => {
    setEmail(submittedEmail);
    setPassword("");
    setStep("confirm");
  });

  function setResettingMode(next: boolean) {
    setStep(next ? "reset" : "password");
    messages.clear();
  }

  return {
    mode,
    confirming: step === "confirm",
    email,
    password,
    busy,
    messages,
    resetting: step === "reset",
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

function ModeTabs({
  mode,
  onPick,
}: {
  mode: Mode;
  onPick: (next: Mode) => void;
}) {
  function onTabKey(event: KeyboardEvent<HTMLButtonElement>) {
    const next = tabKeyTarget(event.key, MODES.indexOf(mode), MODES.length);
    const target = next === null ? undefined : MODES[next];
    if (!target) return;
    event.preventDefault();
    onPick(target);
    const tabs = event.currentTarget.parentElement?.children;
    (tabs?.[next ?? 0] as HTMLElement | undefined)?.focus();
  }

  return (
    <div className="signin-switch" role="tablist" aria-label="Account">
      {MODES.map((tabMode) => (
        <button
          key={tabMode}
          type="button"
          role="tab"
          aria-selected={mode === tabMode}
          tabIndex={mode === tabMode ? 0 : -1}
          className="signin-tab"
          onClick={() => onPick(tabMode)}
          onKeyDown={onTabKey}
        >
          {COPY[tabMode].action}
        </button>
      ))}
    </div>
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
      <button
        type="button"
        className="plover-btn-text"
        onClick={() => void browser.tabs.create({ url: CONNECT_URL })}
      >
        Continue on tryplover.com
      </button>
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
      <button
        type="button"
        className="plover-btn-secondary plover-signin-google"
        disabled={flow.busy}
        onClick={flow.signInWithGoogle}
      >
        Continue with Google
      </button>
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

function Feedback({
  flow,
  signUpNote,
}: {
  flow: SignInFlow;
  signUpNote?: string;
}) {
  const { error, notice } = flow.messages;
  return (
    <>
      {flow.mode === "signUp" && !flow.resetting && signUpNote && (
        <p className="signin-muted">{signUpNote}</p>
      )}
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
    </>
  );
}

interface SignInProps {
  defaultMode?: Mode;
  intro?: boolean;
  confirmationCard?: boolean;
  signUpNote?: string;
  signUpTitle?: string;
  Heading?: ElementType;
}

export function SignIn({
  defaultMode = "signIn",
  intro = true,
  confirmationCard = false,
  signUpNote,
  signUpTitle,
  Heading = "h2",
}: SignInProps) {
  const flow = useSignInFlow(defaultMode);

  if (flow.confirming)
    return (
      <CheckEmail
        card={confirmationCard}
        Heading={Heading}
        email={flow.email}
        onBack={() => flow.pickMode("signIn")}
      />
    );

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
      <Feedback flow={flow} signUpNote={signUpNote} />
      <WebsiteLink />
    </div>
  );
}
