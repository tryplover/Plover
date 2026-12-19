import { browser } from "wxt/browser";
import { ALL_SITES } from "@/features/site-access/origins";
import { Icon } from "@/ui/components/Icon";
import { useCommand } from "@/ui/hooks/useCommand";

export function AllSitesBanner({ onSite }: { onSite?: () => void }) {
  const { run, error } = useCommand();
  return (
    <div className="plover-banner" role="region" aria-label="Show Plover">
      <button
        type="button"
        className="plover-banner__close plover-btn-icon"
        aria-label="Dismiss for a week"
        onClick={() => void run({ type: "siteAccess/dismissBanner" })}
      >
        <Icon name="close" />
      </button>
      <p className="plover-banner__text">
        Plover isn&apos;t on your pages yet.
      </p>
      {error && <p role="alert">{error}</p>}
      <div className="plover-row plover-banner__actions">
        <button
          type="button"
          className="plover-btn-compact"
          onClick={() =>
            void browser.permissions.request({ origins: [ALL_SITES] })
          }
        >
          Show Plover on all sites
        </button>
        {onSite && (
          <button
            type="button"
            className="plover-btn-secondary"
            onClick={onSite}
          >
            Just this site
          </button>
        )}
      </div>
    </div>
  );
}
