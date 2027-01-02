import { browser } from "wxt/browser";
import { ALL_SITES, siteOrigin } from "@/features/site-access/origins";
import type { BuddySize } from "@/shared/types";
import { BlockList } from "@/ui/components/BlockList";
import { Segmented } from "@/ui/components/Segmented";
import { blockLimitProps } from "@/ui/components/UpgradeNote";
import { saveSettings } from "@/ui/hooks/useSaveSettings";
import { useSiteAccess } from "@/ui/hooks/useSiteAccess";
import { Section, Toggle } from "./fields";
import type { SectionProps } from "./sections";

const SIZES: { value: BuddySize; label: string }[] = [
  { value: "small", label: "Small" },
  { value: "medium", label: "Medium" },
  { value: "large", label: "Large" },
];

export function BlockingSection({ settings, local, active }: SectionProps) {
  const { plan } = local.plan;
  return (
    <Section id="blocking" title="Blocking" active={active}>
      <BlockList
        id="blocked-sites"
        inputLabel="Blocked sites"
        items={settings.blocklist}
        {...blockLimitProps(plan, settings.blocklist, local.focus)}
        onChange={(blocklist) => saveSettings({ blocklist })}
        onAdd={(domain) =>
          void browser.permissions.request({ origins: [siteOrigin(domain)] })
        }
      />
    </Section>
  );
}

export function AppearsSection({ settings, save, active }: SectionProps) {
  const allSites = useSiteAccess();
  return (
    <Section id="appears" title="Where Plover appears" active={active}>
      <div className="settings-rows">
        <Toggle
          label="Show Plover on all sites"
          checked={allSites}
          onChange={() =>
            void (allSites
              ? browser.permissions.remove({ origins: [ALL_SITES] })
              : browser.permissions.request({ origins: [ALL_SITES] }))
          }
        />
        <Toggle
          label="Hide the buddy everywhere"
          checked={settings.hideEverywhere}
          onChange={() => save({ hideEverywhere: !settings.hideEverywhere })}
        />
        <div className="settings-row">
          <span className="settings-title">Size on pages</span>
          <Segmented
            name="buddySize"
            label="Size on pages"
            options={SIZES}
            value={settings.buddySize}
            onChange={(buddySize) => save({ buddySize })}
          />
        </div>
      </div>
      <h3 className="settings-subhead">Sites without the buddy</h3>
      <BlockList
        inputLabel="Sites without the buddy"
        items={settings.hiddenSites}
        onChange={(hiddenSites) => saveSettings({ hiddenSites })}
      />
    </Section>
  );
}
