import { useEffect, useRef, useState } from "react";
import { browser } from "wxt/browser";
import { ALL_SITES } from "@/features/site-access/origins";
import {
  STARTER_SITES,
  cleanBlocklist,
  normalizeDomain,
  siteFromInput,
} from "@/features/blocking/domains";
import { useSaveSettings, type SaveOutcome } from "@/ui/hooks/useSaveSettings";
import { useSiteAccess } from "@/ui/hooks/useSiteAccess";
import { Heading } from "./Heading";
import { SiteLogo, hasSiteLogo } from "./site-logos";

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

function useCelebrateFirstSite(siteCount: number, onCelebrate: () => void) {
  const wasEmpty = useRef(siteCount === 0);
  useEffect(() => {
    if (wasEmpty.current && siteCount > 0) onCelebrate();
    wasEmpty.current = siteCount === 0;
  }, [siteCount, onCelebrate]);
}

function SiteChoice({
  domain,
  on,
  onToggle,
}: {
  domain: string;
  on: boolean;
  onToggle: () => void;
}) {
  const name = SITE_NAMES[domain] ?? domain;
  return (
    <li>
      <button
        type="button"
        className="welcome-site"
        aria-pressed={on}
        onClick={onToggle}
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
}

function AddSite({ onAdd }: { onAdd: (domain: string) => Promise<boolean> }) {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function addDraft() {
    const domain = siteFromInput(draft);
    if (!domain) {
      setError("Enter a site like youtube or example.com");
      return;
    }
    setError(null);
    if (await onAdd(domain)) setDraft("");
  }

  return (
    <>
      <div className="plover-row plover-blocklist-add welcome-add">
        <input
          type="text"
          value={draft}
          aria-label="Add another site"
          placeholder="Add another site, like example.com"
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => event.key === "Enter" && void addDraft()}
        />
        <button
          type="button"
          className="plover-btn-compact"
          onClick={() => void addDraft()}
        >
          Add
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </>
  );
}

function AllowAccess({ onNext }: { onNext: () => void }) {
  const [busy, setBusy] = useState(false);

  async function allowAndContinue() {
    setBusy(true);
    try {
      await browser.permissions.request({ origins: [ALL_SITES] });
    } finally {
      setBusy(false);
    }
    onNext();
  }

  return (
    <>
      <p className="welcome-note">
        Chrome will ask to let me read and change sites. I only use it to block
        and to sit in the corner.
      </p>
      <button
        type="button"
        className="plover-btn-brand"
        disabled={busy}
        onClick={() => void allowAndContinue()}
      >
        Allow and continue
      </button>
      <button type="button" className="plover-btn-secondary" onClick={onNext}>
        Not now
      </button>
    </>
  );
}

function BlockActions({
  needsAccess,
  hasSites,
  onNext,
}: {
  needsAccess: boolean;
  hasSites: boolean;
  onNext: () => void;
}) {
  if (needsAccess) return <AllowAccess onNext={onNext} />;
  return (
    <button type="button" className="plover-btn-brand" onClick={onNext}>
      {hasSites ? "Continue" : "Skip for now"}
    </button>
  );
}

function withSite(blocklist: string[], domain: string, on: boolean) {
  if (on) return [...blocklist, domain];
  return blocklist.filter(
    (listedDomain) => normalizeDomain(listedDomain) !== domain,
  );
}

function SiteChoices({
  blocklist,
  listed,
  save,
}: {
  blocklist: string[];
  listed: string[];
  save: (blocklist: string[]) => Promise<SaveOutcome>;
}) {
  const choices = [
    ...BLOCK_CHOICES,
    ...listed.filter((domain) => !BLOCK_CHOICES.includes(domain)),
  ];
  return (
    <ul className="welcome-sites" aria-label="Sites to block">
      {choices.map((domain) => {
        const on = listed.includes(domain);
        return (
          <SiteChoice
            key={domain}
            domain={domain}
            on={on}
            onToggle={() => void save(withSite(blocklist, domain, !on))}
          />
        );
      })}
    </ul>
  );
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
  const listed = cleanBlocklist(blocklist);
  const { save, error } = useSaveSettings();
  const saveList = (next: string[]) => save({ blocklist: next });
  useCelebrateFirstSite(listed.length, onCelebrate);

  return (
    <>
      <Heading>What pulls you off track?</Heading>
      <p className="welcome-body">
        Pick the sites I should block while you focus. You can change them any
        time.
      </p>
      <SiteChoices blocklist={blocklist} listed={listed} save={saveList} />
      <AddSite
        onAdd={async (domain) =>
          listed.includes(domain) ||
          (await saveList(withSite(blocklist, domain, true))) === "saved"
        }
      />
      {error && <p role="alert">{error}</p>}
      <p className="welcome-count" role="status" aria-live="polite">
        {countLine(listed.length)}
      </p>
      <BlockActions
        needsAccess={listed.length > 0 && !granted}
        hasSites={listed.length > 0}
        onNext={onNext}
      />
    </>
  );
}
