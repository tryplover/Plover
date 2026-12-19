import type { Theme } from "@/shared/types";
import { Segmented } from "@/ui/components/Segmented";
import { Section } from "./fields";
import type { SectionProps } from "./sections";

const THEMES: { value: Theme; label: string }[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

export function AppearanceSection({ settings, save, active }: SectionProps) {
  const { theme } = settings;
  return (
    <Section id="appearance" title="Appearance" active={active}>
      <div className="settings-rows">
        <div className="settings-row">
          <span className="settings-text">
            <span className="settings-title">Theme</span>
            {theme === "system" && (
              <span className="settings-sub">
                Matches your computer&apos;s setting.
              </span>
            )}
          </span>
          <Segmented
            name="theme"
            label="Appearance"
            options={THEMES}
            value={theme}
            onChange={(value) => save({ theme: value })}
          />
        </div>
      </div>
    </Section>
  );
}
