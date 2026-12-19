import { useEffect, useState } from "react";
import { SignIn } from "@/ui/components/SignIn";
import { Heading } from "./Heading";

export function SignInStep({
  needsSignIn,
  onNext,
}: {
  needsSignIn: boolean;
  onNext: () => void;
}) {
  const [arrivedSignedOut] = useState(needsSignIn);

  useEffect(() => {
    if (!arrivedSignedOut || needsSignIn) return;
    const id = setTimeout(onNext, 600);
    return () => clearTimeout(id);
  }, [arrivedSignedOut, needsSignIn, onNext]);

  if (needsSignIn)
    return (
      <SignIn
        defaultMode="signUp"
        Heading={Heading}
        signUpNote="You get 7 days of Plover Pro free."
      />
    );
  return (
    <>
      <Heading>You&apos;re all set up</Heading>
      <p className="welcome-done">
        <span aria-hidden="true" className="welcome-tick">
          ✓
        </span>
        You&apos;re signed in.
      </p>
      <button type="button" className="plover-btn-brand" onClick={onNext}>
        Continue
      </button>
    </>
  );
}
