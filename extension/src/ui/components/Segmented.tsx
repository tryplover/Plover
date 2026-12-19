import { useLayoutEffect, useRef } from "react";
import "./Segmented.css";

function useSlidingThumb(value: unknown, options: unknown) {
  const track = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = track.current;
    if (!el) return;
    const place = () => {
      const on = el.querySelector<HTMLElement>(".segment:has(input:checked)");
      el.style.setProperty("--thumb-x", `${on?.offsetLeft ?? 0}px`);
      el.style.setProperty("--thumb-w", `${on?.offsetWidth ?? 0}px`);
      el.dataset.placed = on ? "true" : "false";
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(el);
    return () => observer.disconnect();
  }, [value, options]);
  return track;
}

export function Segmented<T extends string | number>({
  name,
  label,
  options,
  value,
  onChange,
}: {
  name: string;
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const track = useSlidingThumb(value, options);

  return (
    <div ref={track} className="segmented" role="radiogroup" aria-label={label}>
      <span className="segmented-thumb" aria-hidden="true" />
      {options.map((option) => (
        <label key={option.value} className="segment">
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
          />
          {option.label}
        </label>
      ))}
    </div>
  );
}
