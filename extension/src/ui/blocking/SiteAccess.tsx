import { Button } from "@/ui/buttons/Button";
import { useEffect, useState } from "react";
import { browser } from "wxt/browser";
import { bannerState, originForUrl } from "@/features/site-access/origins";
import { AllSitesBanner } from "@/ui/blocking/AllSitesBanner";
import { useAllSitesAccess } from "@/ui/hooks/useSiteAccess";

function useActiveTabOrigin() {
  const [origin, setOrigin] = useState<string | null>(null);
  const [granted, setGranted] = useState(true);

  useEffect(() => {
    let live = true;
    const load = async () => {
      const [tab] = await browser.tabs.query({
        active: true,
        currentWindow: true,
      });
      const tabOrigin = originForUrl(tab?.url);
      if (!tabOrigin) return;
      const has = await browser.permissions.contains({
        origins: [tabOrigin],
      });
      if (!live) return;
      setOrigin(tabOrigin);
      setGranted(has);
    };
    load().catch((error: unknown) => {
      console.error("Plover could not read the site access", error);
    });
    return () => {
      live = false;
    };
  }, []);

  const requestSite = () => {
    if (origin)
      browser.permissions
        .request({ origins: [origin] })
        .then(setGranted)
        .catch((error: unknown) => {
          console.error("Plover could not request site access", error);
        });
  };
  return { canOfferSite: origin !== null && !granted, requestSite };
}

export function SiteAccess({
  dismissedUntil,
  now,
}: {
  dismissedUntil: number;
  now: number;
}) {
  const allSites = useAllSitesAccess();
  const { canOfferSite, requestSite } = useActiveTabOrigin();

  if (allSites === null) return null;
  if (bannerState(allSites, dismissedUntil, now) === "show")
    return <AllSitesBanner onSite={canOfferSite ? requestSite : undefined} />;
  if (!canOfferSite || allSites) return null;
  return (
    <Button variant="secondary" className="plover-link" onClick={requestSite}>
      Show Plover on this site
    </Button>
  );
}
