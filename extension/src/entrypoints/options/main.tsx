import type { ComponentType } from "react";
import { createRoot } from "react-dom/client";
import { useEffect } from "react";
import { updateSettings } from "@/shared/storage";
import type { LocalState, Settings } from "@/shared/types";
import { Room } from "@/ui/components/Room";
import { useCommand } from "@/ui/hooks/useCommand";
import { useExtensionState } from "@/ui/hooks/useExtensionState";
import { useSlidingThumb } from "@/ui/hooks/useSlidingThumb";
import { applyStoredTheme } from "@/ui/theme";
import { AccountSection } from "./AccountSection";
import { AppearanceSection } from "./AppearanceSection";
import { CalendarSection } from "./CalendarSection";
import { FocusSection } from "./FocusSection";
import { PlanSection } from "./PlanSection";
import { ShortcutSection } from "./ShortcutSection";
import { AppearsSection, BlockingSection } from "./SiteSections";
import {
  SECTIONS,
  useSection,
  useSectionFocus,
  type SectionId,
  type SectionProps,
} from "./sections";
import "@/ui/base.css";
import "./options.css";

const FLOOR_Y = 66;

const save = (patch: Partial<Settings>) => void updateSettings(patch);

function SettingsNav({ section }: { section: SectionId }) {
  const track = useSlidingThumb<HTMLElement>('[aria-current="page"]', [
    section,
  ]);
  return (
    <nav ref={track} className="settings-nav" aria-label="Settings sections">
      <span className="settings-nav-thumb" aria-hidden="true" />
      {SECTIONS.map(({ id, title }) => (
        <a
          key={id}
          href={`#${id}`}
          aria-current={id === section ? "page" : undefined}
        >
          {title}
        </a>
      ))}
    </nav>
  );
}

const SECTION_VIEWS: Record<SectionId, ComponentType<SectionProps>> = {
  focus: FocusSection,
  blocking: BlockingSection,
  appears: AppearsSection,
  calendar: CalendarSection,
  appearance: AppearanceSection,
  shortcut: ShortcutSection,
  plan: PlanSection,
  account: AccountSection,
};

function SettingsSections({
  section,
  settings,
  local,
}: {
  section: SectionId;
  settings: Settings;
  local: LocalState;
}) {
  return (
    <main className="settings-main">
      {SECTIONS.map(({ id }) => {
        const View = SECTION_VIEWS[id];
        return (
          <View
            key={id}
            settings={settings}
            local={local}
            save={save}
            active={section === id}
          />
        );
      })}
    </main>
  );
}

function Options() {
  const { settings, local, ready } = useExtensionState();
  const section = useSection();
  const { run } = useCommand();
  useSectionFocus(ready, section);
  useEffect(() => {
    void run({ type: "usage/opened", surface: "options" });
    void run({ type: "plan/refresh" });
  }, [run]);
  if (!ready) return null;

  return (
    <div className="plover-page options">
      <div className="options-layout">
        <SettingsNav section={section} />
        <Room floorY={FLOOR_Y} className="options-room">
          <h1 className="plover-page-title">Settings</h1>
          <SettingsSections
            section={section}
            settings={settings}
            local={local}
          />
        </Room>
      </div>
    </div>
  );
}

applyStoredTheme();
const root = document.getElementById("root");
if (root) {
  createRoot(root).render(<Options />);
}
