import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { browser } from "wxt/browser";
import { Button } from "@/ui/buttons/Button";
import { DoneNote } from "./DoneNote";
import { Heading } from "./Heading";
import { PinChrome } from "./PinChrome";
import { usePinDemo, usePinnedToToolbar } from "./pin-demo";

function PinStatus({ pinned }: { pinned: boolean | null }) {
  if (!pinned) {
    return (
      <p className="welcome-body">
        Click the puzzle piece in your toolbar, then the pin next to Plover.
      </p>
    );
  }
  return <DoneNote>You pinned me.</DoneNote>;
}

function useCelebrateOnPin(pinned: boolean | null, onCelebrate: () => void) {
  const wasPinned = useRef<boolean | null>(null);
  useEffect(() => {
    if (pinned && wasPinned.current === false) onCelebrate();
    wasPinned.current = pinned;
  }, [pinned, onCelebrate]);
}

export function PinStep({
  buddyRef,
  onCelebrate,
}: {
  buddyRef: RefObject<HTMLDivElement | null>;
  onCelebrate: () => void;
}) {
  const pinned = usePinnedToToolbar();
  const [replay, setReplay] = useState(0);
  const { phase, puzzleRef } = usePinDemo(buddyRef, replay);
  useCelebrateOnPin(pinned, onCelebrate);
  const showLogo = pinned === true || phase === "pinned" || phase === "done";

  return (
    <>
      <Heading>Pin me so I&apos;m one click away</Heading>
      <PinStatus pinned={pinned} />
      <PinChrome phase={phase} showLogo={showLogo} puzzleRef={puzzleRef} />
      {!pinned && (
        <Button
          variant="secondary"
          onClick={() => setReplay((count) => count + 1)}
        >
          Show me again
        </Button>
      )}
      <p className="welcome-note">Or press Alt+Shift+O to open me.</p>
      <Button
        variant="brand"
        onClick={() =>
          void browser.action.openPopup().catch(() => window.close())
        }
      >
        Start my first task
      </Button>
    </>
  );
}
