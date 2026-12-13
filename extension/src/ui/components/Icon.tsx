const PATHS = {
  stopwatch:
    "M9 2h6M12 2v3M17.5 7.5l2-2M12 9v5l3 2M12 5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 1 0 0-17",
  play: "M7 4l12 8-12 8z",
  pause: "M8 5v14M16 5v14",
  skip: "M6 6l8 6-8 6zM18 6v12",
  stop: "M9 6.5h6a2.5 2.5 0 0 1 2.5 2.5v6a2.5 2.5 0 0 1-2.5 2.5H9A2.5 2.5 0 0 1 6.5 15V9A2.5 2.5 0 0 1 9 6.5z",
  check: "M5 12.5l4.5 4.5L19 7.5",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  close: "M6 6l12 12M18 6L6 18",
  settings:
    "M12 8.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1",
  history: "M4 12a8 8 0 1 0 2.5-5.8M4 4v4h4M12 8v4l3 2",
  "chevron-up": "M6 15l6-6 6 6",
  "chevron-down": "M6 9l6 6 6-6",
  "arrow-up": "M12 19V5M6 11l6-6 6 6",
  "arrow-down": "M12 5v14M6 13l6 6 6-6",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6",
  more: "M5 11a1 1 0 1 0 0 2a1 1 0 1 0 0-2zM12 11a1 1 0 1 0 0 2a1 1 0 1 0 0-2zM19 11a1 1 0 1 0 0 2a1 1 0 1 0 0-2z",
  expand: "M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7",
  collapse: "M4 14h6v6M3 21l7-7M20 10h-6V4M21 3l-7 7",
  undo: "M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3",
  lock: "M8 11V8a4 4 0 0 1 8 0v3M6 11h12v9H6z",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({
  name,
  filled = false,
  size,
  strokeWidth = 2,
}: {
  name: IconName;
  filled?: boolean;
  size?: number;
  strokeWidth?: number;
}) {
  return (
    <svg
      className="plover-icon"
      style={size ? { width: size, height: size } : undefined}
      viewBox="0 0 24 24"
      fill={filled && name === "play" ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
