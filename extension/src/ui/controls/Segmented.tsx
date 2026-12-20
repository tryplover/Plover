import { useSlidingThumb } from "@/ui/hooks/useSlidingThumb";
import "./Segmented.css";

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
  const track = useSlidingThumb<HTMLDivElement>(".segment:has(input:checked)", [
    value,
    options,
  ]);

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
