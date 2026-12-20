import { useRef } from "react";
import type { KeyboardEvent, RefObject } from "react";
import { formatDuration } from "@/features/tasks/history";
import type { DayFocus } from "@/features/stats/stats";

const MIN_CHART_SCALE_MS = 30 * 60_000;
const MIN_LABELLED_MS = 60_000;
const MAX_BAR_PERCENT = 82;

function targetIndex(key: string, selected: number, last: number) {
  const targets: Record<string, number> = {
    ArrowLeft: selected - 1,
    ArrowRight: selected + 1,
    Home: 0,
    End: last,
  };
  return targets[key];
}

function DayColumn({
  day,
  isSelected,
  scale,
  buttonRef,
  onSelect,
}: {
  day: DayFocus;
  isSelected: boolean;
  scale: number;
  buttonRef: (element: HTMLButtonElement | null) => void;
  onSelect: () => void;
}) {
  const barHeight =
    day.focusMs === 0 ? 2 : `${(day.focusMs / scale) * MAX_BAR_PERCENT}%`;
  return (
    <button
      type="button"
      ref={buttonRef}
      className={`day-col${isSelected ? " day-col-selected" : ""}`}
      aria-pressed={isSelected}
      aria-label={`${day.label}: ${formatDuration(day.focusMs)}`}
      onClick={onSelect}
    >
      <div className="day-bar-area">
        {day.focusMs >= MIN_LABELLED_MS && (
          <span className="day-value" aria-hidden="true">
            {formatDuration(day.focusMs)}
          </span>
        )}
        <div
          className={`day-bar${isSelected ? " day-bar-selected" : ""}`}
          style={{ height: barHeight }}
        />
      </div>
      <span className="day-label">{day.label}</span>
    </button>
  );
}

function DayColumns({
  days,
  selected,
  scale,
  columns,
  onSelect,
  onKeyDown,
}: {
  days: DayFocus[];
  selected: number;
  scale: number;
  columns: RefObject<(HTMLButtonElement | null)[]>;
  onSelect: (index: number) => void;
  onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
}) {
  return (
    <div
      className="day-chart"
      role="group"
      aria-label="Focus time per day"
      onKeyDown={onKeyDown}
    >
      {days.map((day, index) => (
        <DayColumn
          key={day.dayStart}
          day={day}
          isSelected={index === selected}
          scale={scale}
          buttonRef={(element) => {
            columns.current[index] = element;
          }}
          onSelect={() => onSelect(index)}
        />
      ))}
    </div>
  );
}

function useDayKeys(
  selected: number,
  last: number,
  onSelect: (index: number) => void,
) {
  const columns = useRef<(HTMLButtonElement | null)[]>([]);

  function move(to: number) {
    const index = Math.max(0, Math.min(last, to));
    onSelect(index);
    columns.current[index]?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const target = targetIndex(event.key, selected, last);
    if (target === undefined) return;
    event.preventDefault();
    move(target);
  }

  return { columns, move, onKeyDown };
}

function DayNavButton({
  label,
  glyph,
  disabled,
  onClick,
}: {
  label: string;
  glyph: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="day-nav"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
    >
      {glyph}
    </button>
  );
}

export function DayBars({
  days,
  selected,
  onSelect,
}: {
  days: DayFocus[];
  selected: number;
  onSelect: (index: number) => void;
}) {
  const last = days.length - 1;
  const scale = Math.max(...days.map((day) => day.focusMs), MIN_CHART_SCALE_MS);
  const { columns, move, onKeyDown } = useDayKeys(selected, last, onSelect);

  return (
    <div className="day-chart-nav" role="group" aria-label="Day">
      <DayNavButton
        label="Previous day"
        glyph="‹"
        disabled={selected === 0}
        onClick={() => move(selected - 1)}
      />
      <DayColumns
        days={days}
        selected={selected}
        scale={scale}
        columns={columns}
        onSelect={onSelect}
        onKeyDown={onKeyDown}
      />
      <DayNavButton
        label="Next day"
        glyph="›"
        disabled={selected === last}
        onClick={() => move(selected + 1)}
      />
    </div>
  );
}
