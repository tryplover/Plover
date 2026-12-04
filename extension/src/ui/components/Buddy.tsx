import { useId } from "react";
import type { BuddyAnimationState } from "@/shared/types";
import "./Buddy.css";

const LABEL: Record<BuddyAnimationState, string> = {
  idle: "Plover is resting",
  working: "Plover is working with you",
  focus: "Plover is focusing",
  break: "Plover is on a break",
  nudging: "Plover has something for you",
  celebrating: "Plover is celebrating",
};

const CREAM = "#F3EEE1";
const BELLY = "#FAF6EC";
const INK = "#2F4236";
const SAND = "#D9CFB4";
const AMBER = "#E3B55B";
const WHITE = "#FFFFFF";
const EDGE = { stroke: INK, strokeOpacity: 0.28, strokeWidth: 3 } as const;
const EYE_EDGE = { stroke: SAND, strokeWidth: 2.5 } as const;

export function Buddy({
  state,
  onClick,
}: {
  state: BuddyAnimationState;
  onClick?: () => void;
}) {
  const clipId = "plover-belly-" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (
    <div
      className={"plover-buddy plover-buddy--" + state}
      onClick={onClick}
      role="img"
      aria-label={LABEL[state]}
      title={LABEL[state]}
    >
      <svg
        viewBox="0 0 256 280"
        width="100%"
        height="100%"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <clipPath id={clipId}>
            <path d="M128 42.5 C188 42.5 227.5 93 227.5 150 C227.5 210 185 243.5 128 243.5 C71 243.5 28.5 210 28.5 150 C28.5 93 68 42.5 128 42.5Z" />
          </clipPath>
        </defs>
        <ellipse
          className="plover-buddy__shadow"
          cx="128"
          cy="262"
          rx="70"
          ry="9"
          fill={SAND}
          opacity={0.55}
        />
        <g className="plover-buddy__extras">
          <g className="plover-buddy__x-z">
            <path
              d="M196 34 H218 L196 60 H218"
              fill="none"
              stroke="#5E7F6B"
              strokeWidth={7}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
          <g className="plover-buddy__x-dots">
            <circle cx="180" cy="30" r="6" fill="#5E7F6B" opacity={0.45} />
            <circle cx="200" cy="30" r="6" fill="#5E7F6B" opacity={0.7} />
            <circle cx="220" cy="30" r="6" fill="#5E7F6B" opacity={1} />
          </g>
          <g className="plover-buddy__x-spark">
            <path
              d="M214 22 L219 36 L233 41 L219 46 L214 60 L209 46 L195 41 L209 36 Z"
              fill={AMBER}
            />
            <path
              d="M40 40 L43 48 L51 51 L43 54 L40 62 L37 54 L29 51 L37 48 Z"
              fill={AMBER}
            />
          </g>
        </g>
        <g className="plover-buddy__body">
          <ellipse cx="108" cy="244" rx="11" ry="6" fill={SAND} {...EDGE} />
          <ellipse cx="148" cy="244" rx="11" ry="6" fill={SAND} {...EDGE} />
          <g className="plover-buddy__wings" fill={SAND}>
            <g className="plover-buddy__wing plover-buddy__wl">
              <ellipse
                cx="27.1"
                cy="176"
                rx="15.3"
                ry="29.8"
                transform="rotate(22 27.1 176)"
                {...EDGE}
              />
            </g>
            <g className="plover-buddy__wing plover-buddy__wr">
              <ellipse
                cx="228.9"
                cy="176"
                rx="15.3"
                ry="29.8"
                transform="rotate(-22 228.9 176)"
                {...EDGE}
              />
            </g>
          </g>
          <g className="plover-buddy__headg">
            <path
              d="M128 40 C190 40 230 92 230 150 C230 212 186 246 128 246 C70 246 26 212 26 150 C26 92 66 40 128 40Z"
              fill={CREAM}
              stroke={SAND}
              strokeWidth={5}
            />
            <g clipPath={`url(#${clipId})`}>
              <ellipse cx="128" cy="232" rx="78" ry="56" fill={BELLY} />
            </g>
            <g className="plover-buddy__face">
              <g className="plover-buddy__brows">
                <path
                  className="plover-buddy__brow-l"
                  d="M80 107.5 Q92 102.5 104 106.5"
                  fill="none"
                  stroke={SAND}
                  strokeWidth={7}
                  strokeLinecap="round"
                />
                <path
                  className="plover-buddy__brow-r"
                  d="M176 107.5 Q164 102.5 152 106.5"
                  fill="none"
                  stroke={SAND}
                  strokeWidth={7}
                  strokeLinecap="round"
                />
              </g>
              <g className="plover-buddy__eyes">
                <ellipse
                  cx="92"
                  cy="132"
                  rx="21"
                  ry="24.5"
                  fill={WHITE}
                  {...EYE_EDGE}
                />
                <g className="plover-buddy__pupil">
                  <circle cx="92" cy="133" r="9.5" fill={INK} />
                  <circle cx="95.325" cy="129.675" r="2.9" fill={WHITE} />
                </g>
                <ellipse
                  cx="164"
                  cy="132"
                  rx="21"
                  ry="24.5"
                  fill={WHITE}
                  {...EYE_EDGE}
                />
                <g className="plover-buddy__pupil">
                  <circle cx="164" cy="133" r="9.5" fill={INK} />
                  <circle cx="167.325" cy="129.675" r="2.9" fill={WHITE} />
                </g>
              </g>
              <g className="plover-buddy__lid-up">
                <path
                  d="M68 134 A24 27.5 0 0 1 116 134 Z"
                  fill={CREAM}
                  {...EYE_EDGE}
                />
                <path
                  d="M140 134 A24 27.5 0 0 1 188 134 Z"
                  fill={CREAM}
                  {...EYE_EDGE}
                />
              </g>
              <g className="plover-buddy__lid-low">
                <path
                  d="M67 160.5 L67 138 Q92 126 117 138 L117 160.5 Z"
                  fill={CREAM}
                />
                <path
                  d="M70 138 Q92 127 114 138"
                  fill="none"
                  stroke={SAND}
                  strokeWidth={2.5}
                  strokeLinecap="round"
                />
                <path
                  d="M139 160.5 L139 138 Q164 126 189 138 L189 160.5 Z"
                  fill={CREAM}
                />
                <path
                  d="M142 138 Q164 127 186 138"
                  fill="none"
                  stroke={SAND}
                  strokeWidth={2.5}
                  strokeLinecap="round"
                />
              </g>
              <path
                d="M116 152 H140 L128 170 Z"
                fill={AMBER}
                stroke={AMBER}
                strokeWidth={8}
                strokeLinejoin="round"
              />
            </g>
          </g>
        </g>
      </svg>
    </div>
  );
}
