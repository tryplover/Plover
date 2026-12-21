import { SignIn } from "@/ui/signin/SignIn";
import { Button } from "@/ui/buttons/Button";
import { Heading } from "./Heading";
import { DoneNote } from "./DoneNote";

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
      <Button variant="brand" onClick={onNext}>
        Get started
      </Button>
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
      <DoneNote>Your account is ready.</DoneNote>
      <Button variant="brand" onClick={onNext}>
        Choose distractions
      </Button>
    </>
  );
}
