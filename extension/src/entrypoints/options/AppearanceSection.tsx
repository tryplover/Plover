import type { Theme } from "@/shared/types";
import { Segmented } from "@/ui/controls/Segmented";
import { Section } from "./fields";
import { SettingsRow, SettingsRows, SettingsText } from "./rows";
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
      <SettingsRows>
        <SettingsRow>
          <SettingsText
            title="Theme"
            sub={
              theme === "system"
                ? "Matches your computer's setting."
                : undefined
            }
          />
          <Segmented
            name="theme"
            label="Appearance"
            options={THEMES}
            value={theme}
            onChange={(value) => save({ theme: value })}
          />
        </SettingsRow>
      </SettingsRows>
    </Section>
  );
}
