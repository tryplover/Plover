import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { browser } from "wxt/browser";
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
  return (
    <p className="welcome-done">
      <span aria-hidden="true" className="welcome-tick">
        ✓
      </span>
      You pinned me.
    </p>
  );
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
        <button
          type="button"
          className="plover-btn-secondary"
          onClick={() => setReplay((count) => count + 1)}
        >
          Show me again
        </button>
      )}
      <p className="welcome-note">Or press Alt+Shift+O to open me.</p>
      <button
        type="button"
        className="plover-btn-brand"
        onClick={() =>
          void browser.action.openPopup().catch(() => window.close())
        }
      >
        Start my first task
      </button>
    </>
  );
}
