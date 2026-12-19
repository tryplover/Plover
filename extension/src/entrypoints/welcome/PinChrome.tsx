import type { RefObject } from "react";
import type { PinPhase } from "./pin-demo";

const PUZZLE = (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M20.5 11H19V7a2 2 0 0 0-2-2h-4V3.5a2.5 2.5 0 0 0-5 0V5H4a2 2 0 0 0-2 2v3.8h1.5a2.7 2.7 0 0 1 0 5.4H2V20a2 2 0 0 0 2 2h3.8v-1.5a2.7 2.7 0 0 1 5.4 0V22H17a2 2 0 0 0 2-2v-4h1.5a2.5 2.5 0 0 0 0-5z" />
  </svg>
);

const PIN = (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M9 3h6l-1 6.5 3 3.5H7l3-3.5z" />
    <path d="M12 13v8" />
  </svg>
);

const CURSOR = (
  <svg viewBox="0 0 18 24" aria-hidden="true">
    <path
      d="M1 1 L1 19 L6 14.5 L9.5 22 L12.5 20.7 L9 13.3 L15.5 13.3 Z"
      fill="#fff"
      stroke="#111"
      strokeWidth={1.4}
      strokeLinejoin="round"
    />
  </svg>
);

function ExtensionsMenu({ phase }: { phase: PinPhase }) {
  return (
    <div className={`welcome-xmenu welcome-xmenu--${phase}`}>
      <p className="welcome-xmenu__title">Extensions</p>
      <div className="welcome-xmenu__row">
        <img src="/icon/48.png" alt="" />
        <span className="welcome-xmenu__name">Plover</span>
        <span className="welcome-xmenu__pin">
          {PIN}
          <span className="welcome-xmenu__tip">Pin</span>
        </span>
      </div>
      <span className="welcome-xmenu__cursor">{CURSOR}</span>
    </div>
  );
}

export function PinChrome({
  phase,
  showLogo,
  puzzleRef,
}: {
  phase: PinPhase;
  showLogo: boolean;
  puzzleRef: RefObject<HTMLSpanElement | null>;
}) {
  const menuOpen = phase !== "wait" && phase !== "done";
  return (
    <div className="welcome-chrome" aria-hidden="true">
      <span className="welcome-chrome__address" />
      <span
        ref={puzzleRef}
        className={
          "welcome-chrome__puzzle" +
          (phase === "menu" ? " welcome-chrome__puzzle--bump" : "")
        }
      >
        {PUZZLE}
      </span>
      <span
        className={
          "welcome-chrome__slot" + (showLogo ? " welcome-chrome__slot--on" : "")
        }
      >
        <img src="/icon/48.png" alt="" />
      </span>
      {menuOpen && <ExtensionsMenu phase={phase} />}
    </div>
  );
}
