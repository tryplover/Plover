import { useEffect, useRef, useState } from "react";
import {
  calendarHintVisible,
  nextEvent,
  resolveShorten,
  shortenMinutes,
} from "@/features/calendar/events";
import type { CalendarEvent } from "@/shared/types";
import { useCommand } from "@/ui/hooks/useCommand";

export function CalendarNext({
  events,
  connected,
  now,
}: {
  events: CalendarEvent[];
  connected: boolean;
  now: number;
}) {
  const next = connected ? nextEvent(events, now) : null;
  if (!next) return null;
  const mins = Math.ceil((next.start - now) / 60_000);
  return (
    <div className="plover-card">
      <p className="plover-chip">
        <span className="plover-chip-title" title={next.title}>
          {next.title}
        </span>{" "}
        <span className="plover-chip-meta">
          {mins <= 0 ? "now" : `in ${mins} min`}
        </span>
      </p>
    </div>
  );
}

export function CalendarHint({
  connected,
  dismissed,
}: {
  connected: boolean;
  dismissed: boolean;
}) {
  if (!calendarHintVisible(connected, dismissed)) return null;
  return <HintCard />;
}

function HintCard() {
  const { run, error } = useCommand();
  return (
    <div className="plover-hint" role="region" aria-label="Google Calendar">
      <p>
        See meetings next to your blocks ·{" "}
        <button
          type="button"
          className="plover-btn-text"
          onClick={() => void run({ type: "calendar/connect" })}
        >
          Connect Google Calendar
        </button>
      </p>
      <button
        type="button"
        className="plover-btn-text"
        aria-label="Dismiss"
        onClick={() => void run({ type: "calendar/dismissHint" })}
      >
        ×
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

function useFocusOnMount(takeFocus: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!takeFocus) return;
    const el = ref.current;
    if (!el) return;
    el.scrollIntoView({ block: "nearest", behavior: "auto" });
    el.querySelector("button")?.focus({ preventScroll: true });
  }, [takeFocus]);
  return ref;
}

function ConflictActions({
  minutes,
  onShorten,
  onAnyway,
}: {
  minutes: number | null;
  onShorten: () => void;
  onAnyway: () => void;
}) {
  return (
    <div className="plover-row">
      {minutes !== null && (
        <button
          type="button"
          className="plover-btn-compact"
          onClick={onShorten}
        >
          Shorten to {minutes} min
        </button>
      )}
      <button type="button" className="plover-btn-secondary" onClick={onAnyway}>
        Start anyway
      </button>
    </div>
  );
}

export function ConflictOffer({
  event,
  now,
  onShorten,
  onAnyway,
  takeFocus = false,
}: {
  event: CalendarEvent;
  now: number;
  onShorten: (endBy: number) => void;
  onAnyway: () => void;
  takeFocus?: boolean;
}) {
  const ref = useFocusOnMount(takeFocus);
  const [tooClose, setTooClose] = useState(false);
  const minutes = shortenMinutes(event, now);
  const canShorten = !tooClose && minutes !== null;

  function shorten() {
    const shortened = resolveShorten(event, Date.now());
    if ("endBy" in shortened) onShorten(shortened.endBy);
    else setTooClose(true);
  }

  return (
    <div
      ref={ref}
      className="plover-conflict"
      role="alert"
      aria-label={`Calendar conflict with ${event.title}`}
    >
      <p>{event.title} starts during your block.</p>
      {!canShorten && <p>Too close to {event.title} to shorten.</p>}
      <ConflictActions
        minutes={canShorten ? minutes : null}
        onShorten={shorten}
        onAnyway={onAnyway}
      />
    </div>
  );
}
