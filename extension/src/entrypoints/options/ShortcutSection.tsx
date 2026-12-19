import { browser } from "wxt/browser";
import { Section } from "./fields";
import { useShortcut, type SectionProps } from "./sections";

export function ShortcutSection({ active }: SectionProps) {
  const shortcut = useShortcut();
  return (
    <Section id="shortcut" title="Keyboard shortcut" active={active}>
      <div className="settings-rows">
        <div className="settings-row">
          <span className="settings-text">
            <span className="settings-title">Open Plover</span>
            <span className="settings-sub" aria-live="polite">
              {shortcut ?? ""}
            </span>
          </span>
          <button
            type="button"
            className="plover-btn-secondary"
            onClick={() =>
              void browser.tabs.create({
                url: "chrome://extensions/shortcuts",
              })
            }
          >
            Change shortcut
          </button>
        </div>
      </div>
    </Section>
  );
}
