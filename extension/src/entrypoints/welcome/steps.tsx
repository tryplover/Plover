import { useEffect, useState } from "react";
import { SignIn } from "@/ui/signin/SignIn";
import { Button } from "@/ui/buttons/Button";
import { Heading } from "./Heading";
import { DoneNote } from "./DoneNote";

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

  if (needsSignIn) return <SignIn defaultMode="signUp" Heading={Heading} />;
  return (
    <>
      <Heading>You&apos;re all set up</Heading>
      <DoneNote>You&apos;re signed in.</DoneNote>
      <Button variant="brand" onClick={onNext}>
        Continue
      </Button>
    </>
  );
}
