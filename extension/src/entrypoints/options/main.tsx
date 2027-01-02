import type { ComponentType } from "react";
import { createRoot } from "react-dom/client";
import { useEffect } from "react";
import type { LocalState, Settings } from "@/shared/types";
import { Room } from "@/ui/components/Room";
import { useCommand } from "@/ui/hooks/useCommand";
import { useSaveSettings } from "@/ui/hooks/useSaveSettings";
import { useStoredState } from "@/ui/hooks/useStoredState";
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

function SettingsNav({ section }: { section: SectionId }) {
  return (
    <nav className="settings-nav" aria-label="Settings sections">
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
  const { save, error } = useSaveSettings();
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
      {error && (
        <p role="alert" className="settings-save-error">
          {error}
        </p>
      )}
    </main>
  );
}

function Options() {
  const { settings, local, ready } = useStoredState();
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
