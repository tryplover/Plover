import { browser } from "wxt/browser";
import { Button } from "@/ui/buttons/Button";
import { Section } from "./fields";
import { SettingsRow, SettingsRows, SettingsText } from "./rows";
import { useShortcut, type SectionProps } from "./sections";

export function ShortcutSection({ active }: SectionProps) {
  const shortcut = useShortcut();
  return (
    <Section id="shortcut" title="Keyboard shortcut" active={active}>
      <SettingsRows>
        <SettingsRow>
          <SettingsText title="Open Plover" sub={shortcut ?? ""} live />
          <Button
            variant="secondary"
            onClick={() =>
              void browser.tabs.create({
                url: "chrome://extensions/shortcuts",
              })
            }
          >
            Change shortcut
          </Button>
        </SettingsRow>
      </SettingsRows>
    </Section>
  );
}
