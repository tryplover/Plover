import { useRef, useState } from "react";
import type { MouseEvent, PointerEvent } from "react";
import { nearestCorner } from "@/features/buddy/visibility";
import { updateSettings } from "@/shared/storage";

const DRAG_THRESHOLD = 4;

interface DragStart {
  x: number;
  y: number;
  dx: number;
  dy: number;
  moved: boolean;
}

function isBelowThreshold(dragStart: DragStart, event: PointerEvent): boolean {
  return (
    !dragStart.moved &&
    Math.hypot(event.clientX - dragStart.x, event.clientY - dragStart.y) <
      DRAG_THRESHOLD
  );
}

function dragStartAt(event: PointerEvent, box: DOMRect | undefined): DragStart {
  return {
    x: event.clientX,
    y: event.clientY,
    dx: box ? event.clientX - box.left : 0,
    dy: box ? event.clientY - box.top : 0,
    moved: false,
  };
}

function saveCornerNear(event: PointerEvent): void {
  void updateSettings({
    buddyCorner: nearestCorner(
      event.clientX,
      event.clientY,
      window.innerWidth,
      window.innerHeight,
    ),
  });
}

function beginGesture(event: PointerEvent, player: HTMLElement | null) {
  event.currentTarget.setPointerCapture(event.pointerId);
  return dragStartAt(event, player?.getBoundingClientRect());
}

function useClickSuppression() {
  const suppressed = useRef(false);
  return {
    suppress: (value: boolean) => {
      suppressed.current = value;
    },
    consume: () => {
      const wasSuppressed = suppressed.current;
      suppressed.current = false;
      return wasSuppressed;
    },
  };
}

function dragPosition(dragStart: DragStart, event: PointerEvent) {
  return { x: event.clientX - dragStart.dx, y: event.clientY - dragStart.dy };
}

function trackMove(dragStart: DragStart | null, event: PointerEvent) {
  if (!dragStart || isBelowThreshold(dragStart, event)) return null;
  dragStart.moved = true;
  return dragPosition(dragStart, event);
}

function useDragGesture() {
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const start = useRef<DragStart | null>(null);
  const playerRef = useRef<HTMLDivElement>(null);
  const clicks = useClickSuppression();

  function onPointerDown(event: PointerEvent) {
    if (event.button !== 0) return;
    clicks.suppress(false);
    start.current = beginGesture(event, playerRef.current);
  }

  function onPointerMove(event: PointerEvent) {
    const position = trackMove(start.current, event);
    if (position) setDrag(position);
  }

  function onPointerUp(event: PointerEvent) {
    const moved = start.current?.moved;
    start.current = null;
    if (!moved) return;
    clicks.suppress(true);
    setDrag(null);
    saveCornerNear(event);
  }

  function onPointerCancel() {
    start.current = null;
    setDrag(null);
  }

  return {
    drag,
    playerRef,
    consumeSuppressedClick: clicks.consume,
    pointerHandlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel,
    },
  };
}

export function useBuddyDrag(onToggle: () => void) {
  const { drag, playerRef, consumeSuppressedClick, pointerHandlers } =
    useDragGesture();

  function onFaceClick(event: MouseEvent) {
    const afterDrag = consumeSuppressedClick();
    if (afterDrag && event.detail !== 0) return;
    onToggle();
  }

  return {
    drag,
    playerRef,
    faceHandlers: { onClick: onFaceClick, ...pointerHandlers },
  };
}
