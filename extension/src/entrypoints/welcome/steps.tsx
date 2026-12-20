import { SignIn } from "@/ui/components/SignIn";
import { Heading } from "./Heading";

export function IntroStep({ onNext }: { onNext: () => void }) {
  return (
    <>
      <Heading>Hi, I&apos;m Plover.</Heading>
      <p className="welcome-body">
        I&apos;m a little bird who sits on your pages and keeps you company
        while you work.
      </p>
      <p className="welcome-body">
        I run a focus timer, block the sites that pull you away and can show
        your calendar.
      </p>
      <p className="welcome-body">Your tasks stay on this device.</p>
      <button type="button" className="plover-btn-brand" onClick={onNext}>
        Get started
      </button>
    </>
  );
}

export function SignInStep({
  needsSignIn,
  onNext,
}: {
  needsSignIn: boolean;
  onNext: () => void;
}) {
  if (needsSignIn)
    return (
      <SignIn
        defaultMode="signUp"
        Heading={Heading}
        signUpTitle="Create your account"
        signUpNote="You get 7 days of Plover Pro free."
      />
    );
  return (
    <>
      <Heading>You&apos;re signed in.</Heading>
      <p className="welcome-done">
        <span aria-hidden="true" className="welcome-tick">
          ✓
        </span>
        Your account is ready.
      </p>
      <button type="button" className="plover-btn-brand" onClick={onNext}>
        Choose distractions
      </button>
    </>
  );
}
