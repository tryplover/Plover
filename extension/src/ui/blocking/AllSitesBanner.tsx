import { IconButton } from "@/ui/buttons/IconButton";
import { Button } from "@/ui/buttons/Button";
import { browser } from "wxt/browser";
import { ALL_SITES } from "@/features/site-access/origins";
import { Icon } from "@/ui/visuals/Icon";
import { useCommand } from "@/ui/hooks/useCommand";

export function AllSitesBanner({ onSite }: { onSite?: () => void }) {
  const { run, error } = useCommand();
  return (
    <div className="plover-banner" role="region" aria-label="Show Plover">
      <IconButton
        className="plover-banner__close"
        label="Dismiss for a week"
        onClick={() => void run({ type: "siteAccess/dismissBanner" })}
      >
        <Icon name="close" />
      </IconButton>
      <p className="plover-banner__text">
        Plover isn&apos;t on your pages yet.
      </p>
      {error && <p role="alert">{error}</p>}
      <div className="plover-row plover-banner__actions">
        <Button
          variant="compact"
          onClick={() =>
            void browser.permissions.request({ origins: [ALL_SITES] })
          }
        >
          Show Plover on all sites
        </Button>
        {onSite && (
          <Button variant="secondary" onClick={onSite}>
            Just this site
          </Button>
        )}
      </div>
    </div>
  );
}
