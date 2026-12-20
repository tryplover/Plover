import type { ReactNode } from "react";
import { normalizeDomain } from "@/features/blocking/domains";
import { updateSettings } from "@/shared/storage";
import type { Settings } from "@/shared/types";

function MenuButton({
  primary,
  onClick,
  children,
}: {
  primary?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={primary ? "plover-primary" : undefined}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

export function HideMenu({
  settings,
  hint,
  below,
}: {
  settings: Settings;
  hint: boolean;
  below: boolean;
}) {
  const host = normalizeDomain(location.hostname);
  return (
    <div className={`plover-buddy-menu ${below ? "plover-below" : ""}`}>
      <div className="plover-row">
        {hint && <p className="plover-drag-hint">Drag me if I'm in the way</p>}
        {host && (
          <MenuButton
            primary
            onClick={() =>
              void updateSettings({
                hiddenSites: [...new Set([...settings.hiddenSites, host])],
              })
            }
          >
            Hide on this site
          </MenuButton>
        )}
        <MenuButton
          onClick={() => void updateSettings({ hideEverywhere: true })}
        >
          Hide everywhere
        </MenuButton>
      </div>
    </div>
  );
}
