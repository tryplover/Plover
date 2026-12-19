import { useEffect, useRef, useState, type RefObject } from "react";
import type { BuddySnapshot } from "@/features/buddy/buddy-state";
import {
  isCloseKey,
  isPanelCloseMessage,
  isPanelHeightMessage,
  shouldCloseOnPointer,
} from "@/features/buddy/panel-dismiss";
import {
  followAttention,
  needsAttention,
  type PanelState,
} from "@/features/buddy/player";
import { showDragHint } from "@/features/buddy/visibility";
import type { BuddyCorner, BuddySize, Theme } from "@/shared/types";
import type { PanelFrame } from "./panel-frame";
import { sendLogged } from "./send-logged";

const CLOSED: PanelState = { open: false, auto: false };

export function usePanelState(snap: BuddySnapshot | null) {
  const [panelState, setPanelState] = useState<PanelState>(CLOSED);
  const attention = useRef<boolean | null>(null);
  const attentionNow = snap ? needsAttention(snap) : null;

  useEffect(() => {
    if (attentionNow === null) return;
    const was = attention.current;
    attention.current = attentionNow;
    if (was === null) return;
    setPanelState((previous) => followAttention(previous, was, attentionNow));
  }, [attentionNow]);

  return { panelState, setPanelState };
}

export function usePanelFrame(
  panel: PanelFrame,
  view: {
    shown: boolean;
    corner: BuddyCorner;
    size: BuddySize;
    theme: Theme;
  },
) {
  const { shown, corner, size, theme } = view;
  useEffect(() => panel.setTheme(theme), [panel, theme]);
  useEffect(() => {
    if (shown) panel.show(corner, size);
    else panel.hide();
  }, [shown, corner, size, panel]);
  useEffect(() => () => panel.hide(), [panel]);
}

export function useDragHint(open: boolean, snap: BuddySnapshot | null) {
  const seen = snap?.dragHintSeen ?? true;
  const [hintShown, setHintShown] = useState(false);
  const [prevOpen, setPrevOpen] = useState(false);
  if (open !== prevOpen) {
    setPrevOpen(open);
    setHintShown(open && !seen);
  }
  useEffect(() => {
    if (open && !seen) void sendLogged({ type: "buddy/dragHintSeen" });
  }, [open, seen]);
  return showDragHint(open, seen, hintShown);
}

function handlePanelMessage(
  event: MessageEvent,
  panel: PanelFrame,
  closeAndFocus: () => void,
): void {
  const frameWindow = panel.frameWindow();
  if (isPanelCloseMessage(event.data, event.source, frameWindow))
    closeAndFocus();
  else if (isPanelHeightMessage(event.data, event.source, frameWindow))
    panel.setContentHeight(event.data.height);
}

export function usePanelDismissal({
  open,
  hostEl,
  panel,
  faceRef,
  onClose,
}: {
  open: boolean;
  hostEl: HTMLElement;
  panel: PanelFrame;
  faceRef: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const closeAndFocus = () => {
      onClose();
      faceRef.current?.focus();
    };
    const onKey = (event: KeyboardEvent) => {
      if (isCloseKey(event.key)) closeAndFocus();
    };
    const onPointer = (event: PointerEvent) => {
      if (
        shouldCloseOnPointer(event.composedPath(), hostEl, panel.frameElement())
      )
        onClose();
    };
    const onMessage = (event: MessageEvent) =>
      handlePanelMessage(event, panel, closeAndFocus);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("pointerdown", onPointer, true);
    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("pointerdown", onPointer, true);
      window.removeEventListener("message", onMessage);
    };
  }, [open, hostEl, panel, faceRef, onClose]);
}
