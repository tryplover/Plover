import { useEffect, useRef, useState } from "react";
import type { ReactNode, RefObject } from "react";
import { browser } from "wxt/browser";
import { ALL_SITES } from "@/features/site-access/origins";
import {
  STARTER_SITES,
  cleanBlocklist,
  normalizeDomain,
  siteFromInput,
} from "@/features/blocking/domains";
import { updateSettings } from "@/shared/storage";
import { useSiteAccess } from "@/ui/hooks/useSiteAccess";
import { SignIn } from "@/ui/components/SignIn";
import { SiteLogo, hasSiteLogo } from "./site-logos";

function Heading({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, []);
  return (
    <h1 ref={ref} tabIndex={-1} className="plover-heading welcome-heading">
      {children}
    </h1>
  );
}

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

const SITE_NAMES: Record<string, string> = {
  "youtube.com": "YouTube",
  "reddit.com": "Reddit",
  "x.com": "X",
  "instagram.com": "Instagram",
  "tiktok.com": "TikTok",
  "facebook.com": "Facebook",
  "netflix.com": "Netflix",
  "twitch.tv": "Twitch",
};

const BLOCK_CHOICES = [
  ...STARTER_SITES,
  ...["netflix.com", "twitch.tv"].filter(
    (domain) => !STARTER_SITES.includes(domain),
  ),
];

function countLine(count: number) {
  if (count === 0) return "No sites added yet";
  return count === 1 ? "1 site added" : `${count} sites added`;
}

export function BlockStep({
  blocklist,
  onNext,
  onCelebrate,
}: {
  blocklist: string[];
  onNext: () => void;
  onCelebrate: () => void;
}) {
  const granted = useSiteAccess();
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const listed = cleanBlocklist(blocklist);
  const choices = [
    ...BLOCK_CHOICES,
    ...listed.filter((domain) => !BLOCK_CHOICES.includes(domain)),
  ];
  const wasEmpty = useRef(listed.length === 0);

  useEffect(() => {
    if (wasEmpty.current && listed.length > 0) onCelebrate();
    wasEmpty.current = listed.length === 0;
  }, [listed.length, onCelebrate]);

  function setSite(domain: string, on: boolean) {
    const next = on
      ? [...blocklist, domain]
      : blocklist.filter(
          (listedDomain) => normalizeDomain(listedDomain) !== domain,
        );
    void updateSettings({ blocklist: next });
  }

  function addDraft() {
    const domain = siteFromInput(draft);
    if (!domain) {
      setError("Enter a site like youtube or example.com");
      return;
    }
    setError(null);
    setDraft("");
    if (!listed.includes(domain)) setSite(domain, true);
  }

  async function allowAndContinue() {
    setBusy(true);
    try {
      await browser.permissions.request({ origins: [ALL_SITES] });
    } finally {
      setBusy(false);
    }
    onNext();
  }

  const needsAccess = listed.length > 0 && !granted;

  return (
    <>
      <Heading>What pulls you off track?</Heading>
      <p className="welcome-body">
        Pick the sites I should block while you focus. You can change them any
        time.
      </p>
      <ul className="welcome-sites" aria-label="Sites to block">
        {choices.map((domain) => {
          const on = listed.includes(domain);
          const name = SITE_NAMES[domain] ?? domain;
          return (
            <li key={domain}>
              <button
                type="button"
                className="welcome-site"
                aria-pressed={on}
                onClick={() => setSite(domain, !on)}
              >
                <span className="welcome-site__tile" aria-hidden="true">
                  {hasSiteLogo(domain) ? (
                    <SiteLogo domain={domain} />
                  ) : (
                    name.charAt(0).toUpperCase()
                  )}
                </span>
                <span className="welcome-site__name">{name}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="plover-row plover-blocklist-add welcome-add">
        <input
          type="text"
          value={draft}
          aria-label="Add another site"
          placeholder="Add another site, like example.com"
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => event.key === "Enter" && addDraft()}
        />
        <button type="button" className="plover-btn-compact" onClick={addDraft}>
          Add
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      <p className="welcome-count" role="status" aria-live="polite">
        {countLine(listed.length)}
      </p>
      {needsAccess && (
        <p className="welcome-note">
          Chrome will ask to let me read and change sites. I only use it to
          block and to sit in the corner.
        </p>
      )}
      {needsAccess ? (
        <>
          <button
            type="button"
            className="plover-btn-brand"
            disabled={busy}
            onClick={() => void allowAndContinue()}
          >
            Allow and continue
          </button>
          <button
            type="button"
            className="plover-btn-secondary"
            onClick={onNext}
          >
            Not now
          </button>
        </>
      ) : (
        <button type="button" className="plover-btn-brand" onClick={onNext}>
          {listed.length > 0 ? "Continue" : "Skip for now"}
        </button>
      )}
    </>
  );
}

type PinPhase = "wait" | "menu" | "hover" | "click" | "pinned" | "done";

const PIN_STEPS: [PinPhase, number][] = [
  ["hover", 550],
  ["click", 900],
  ["pinned", 250],
  ["done", 1100],
];

function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function flyInto(from: HTMLElement, to: HTMLElement) {
  const r0 = from.getBoundingClientRect();
  const r1 = to.getBoundingClientRect();
  const flier = from.cloneNode(true) as HTMLElement;
  flier.classList.add("welcome-flier");
  Object.assign(flier.style, {
    left: `${r0.left}px`,
    top: `${r0.top}px`,
    width: `${r0.width}px`,
    height: `${r0.height}px`,
  });
  document.body.append(flier);
  from.style.visibility = "hidden";
  const endScale = 0.22;
  const offsetX = r1.left + r1.width / 2 - (r0.width * endScale) / 2 - r0.left;
  const offsetY = r1.top + r1.height / 2 - (r0.height * endScale) / 2 - r0.top;
  const at = (dx: number, dy: number, scale: number, turn = 0) =>
    `translate(${dx}px, ${dy}px) scale(${scale}) rotate(${turn}deg)`;
  const flight = flier.animate(
    [
      { transform: at(0, 0, 1) },
      { transform: at(0, 6, 1.04), offset: 0.1 },
      {
        transform: at(offsetX / 2 + 30, Math.min(0, offsetY) - 10, 0.6, -8),
        offset: 0.55,
      },
      { transform: at(offsetX, offsetY, endScale), opacity: 1, offset: 0.92 },
      { transform: at(offsetX, offsetY, endScale * 0.6), opacity: 0 },
    ],
    {
      duration: 820,
      easing: "cubic-bezier(0.45, 0, 0.35, 1)",
      fill: "forwards",
    },
  );
  return {
    landed: flight.finished,
    cleanup: () => flier.remove(),
  };
}

function usePinnedToToolbar() {
  const [pinned, setPinned] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    const refresh = () => {
      void browser.action.getUserSettings().then((settings) => {
        if (alive) setPinned(settings.isOnToolbar);
      });
    };
    refresh();
    browser.action.onUserSettingsChanged.addListener(refresh);
    return () => {
      alive = false;
      browser.action.onUserSettingsChanged.removeListener(refresh);
    };
  }, []);
  return pinned;
}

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

export function PinStep({
  buddyRef,
  onCelebrate,
}: {
  buddyRef: RefObject<HTMLDivElement | null>;
  onCelebrate: () => void;
}) {
  const pinned = usePinnedToToolbar();
  const [phase, setPhase] = useState<PinPhase>("wait");
  const [run, setRun] = useState(0);
  const puzzleRef = useRef<HTMLSpanElement>(null);
  const wasPinned = useRef<boolean | null>(null);

  useEffect(() => {
    if (pinned && wasPinned.current === false) onCelebrate();
    wasPinned.current = pinned;
  }, [pinned, onCelebrate]);

  useEffect(() => {
    const buddy = buddyRef.current;
    const puzzle = puzzleRef.current;
    if (!buddy || !puzzle) return;
    if (reducedMotion()) {
      const id = setTimeout(() => setPhase("done"), 0);
      return () => clearTimeout(id);
    }
    let alive = true;
    const timers: ReturnType<typeof setTimeout>[] = [];
    let flight: ReturnType<typeof flyInto> | null = null;
    const later = (ms: number, fn: () => void) => {
      timers.push(setTimeout(() => alive && fn(), ms));
    };
    const comeBack = () => {
      buddy.style.visibility = "";
      buddy.animate(
        [
          { transform: "translateY(-24px)", opacity: 0 },
          { transform: "none", opacity: 1 },
        ],
        { duration: 360, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" },
      );
    };
    timers.push(setTimeout(() => setPhase("wait"), 0));
    later(650, () => {
      flight = flyInto(buddy, puzzle);
      void flight.landed.then(() => {
        flight?.cleanup();
        if (!alive) return;
        setPhase("menu");
        let at = 0;
        for (const [next, ms] of PIN_STEPS) {
          at += ms;
          later(at, () => setPhase(next));
        }
        later(at + 200, comeBack);
      });
    });
    return () => {
      alive = false;
      timers.forEach(clearTimeout);
      flight?.cleanup();
      buddy.style.visibility = "";
    };
  }, [buddyRef, run]);

  const menuOpen = phase !== "wait" && phase !== "done";
  const showLogo = pinned === true || phase === "pinned" || phase === "done";

  return (
    <>
      <Heading>Pin me so I&apos;m one click away</Heading>
      {pinned ? (
        <p className="welcome-done">
          <span aria-hidden="true" className="welcome-tick">
            ✓
          </span>
          You pinned me.
        </p>
      ) : (
        <p className="welcome-body">
          Click the puzzle piece in your toolbar, then the pin next to Plover.
        </p>
      )}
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
            "welcome-chrome__slot" +
            (showLogo ? " welcome-chrome__slot--on" : "")
          }
        >
          <img src="/icon/48.png" alt="" />
        </span>
        {menuOpen && (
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
        )}
      </div>
      {!pinned && (
        <button
          type="button"
          className="plover-btn-secondary"
          onClick={() => setRun((count) => count + 1)}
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
