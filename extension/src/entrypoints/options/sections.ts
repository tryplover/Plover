import { useEffect, useRef, useState } from "react";
import { browser } from "wxt/browser";
import type { LocalState, Settings } from "@/shared/types";

export const SECTIONS = [
  { id: "focus", title: "Focus" },
  { id: "blocking", title: "Blocking" },
  { id: "appears", title: "Where Plover appears" },
  { id: "calendar", title: "Calendar" },
  { id: "appearance", title: "Appearance" },
  { id: "shortcut", title: "Keyboard shortcut" },
  { id: "plan", title: "Plan" },
  { id: "account", title: "Account" },
] as const;

export type SectionId = (typeof SECTIONS)[number]["id"];

export type SaveSettings = (patch: Partial<Settings>) => void;

export interface SectionProps {
  settings: Settings;
  local: LocalState;
  save: SaveSettings;
  active: boolean;
}

function sectionFromHash(): SectionId {
  const id = location.hash.slice(1);
  if (id === "blocked-sites") return "blocking";
  return SECTIONS.find((section) => section.id === id)?.id ?? "focus";
}

export function useSection(): SectionId {
  const [section, setSection] = useState(sectionFromHash);
  useEffect(() => {
    const onChange = () => setSection(sectionFromHash());
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return section;
}

export function useSectionFocus(ready: boolean, section: SectionId) {
  const shownBefore = useRef<SectionId | null>(null);
  useEffect(() => {
    if (!ready) return;
    const title = SECTIONS.find((entry) => entry.id === section)?.title;
    document.title = `${title} · Plover settings`;
    if (shownBefore.current && shownBefore.current !== section) {
      window.scrollTo(0, 0);
      document
        .getElementById(`${section}-title`)
        ?.focus({ preventScroll: true });
    }
    shownBefore.current = section;
  }, [ready, section]);
}

export function useShortcut(): string | null {
  const [shortcut, setShortcut] = useState<string | null>(null);
  useEffect(() => {
    void browser.commands.getAll().then((commands) => {
      setShortcut(
        commands.find((command) => command.name === "_execute_action")
          ?.shortcut || "Not set",
      );
    });
  }, []);
  return shortcut;
}
