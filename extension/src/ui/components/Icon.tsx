const PATHS = {
  play: "M7 4l12 8-12 8z",
  pause:
    "M8.5 5h-1a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1zM16.5 5h-1a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1z",
  skip: "M5 5l10 7-10 7zM19 5v14",
  stop: "M8 6h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z",
  check: "M5 12.5l4.5 4.5L19 7.5",
  plus: "M12 5v14M5 12h14",
  close: "M6 6l12 12M18 6L6 18",
  settings:
    "M9.84 5.03L10.31 2.14L13.69 2.14L14.16 5.03L15.41 5.54L17.77 3.83L20.17 6.23L18.46 8.59L18.97 9.84L21.86 10.31L21.86 13.69L18.97 14.16L18.46 15.41L20.17 17.77L17.77 20.17L15.41 18.46L14.16 18.97L13.69 21.86L10.31 21.86L9.84 18.97L8.59 18.46L6.23 20.17L3.83 17.77L5.54 15.41L5.03 14.16L2.14 13.69L2.14 10.31L5.03 9.84L5.54 8.59L3.83 6.23L6.23 3.83L8.59 5.54zM12 9.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5z",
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
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({
  name,
  filled = false,
}: {
  name: IconName;
  filled?: boolean;
}) {
  return (
    <svg
      className="plover-icon"
      viewBox="0 0 24 24"
      fill={
        filled && (name === "play" || name === "stop" || name === "pause")
          ? "currentColor"
          : "none"
      }
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
