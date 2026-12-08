import { useId } from "react";

export function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: () => void;
}) {
  const id = useId();
  return (
    <label className="plover-toggle">
      <span className="plover-toggle-text">
        <span id={`${id}-label`} className="plover-toggle-title">
          {label}
        </span>
        {description && (
          <span id={`${id}-desc`} className="plover-toggle-desc">
            {description}
          </span>
        )}
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        aria-labelledby={`${id}-label`}
        aria-describedby={description ? `${id}-desc` : undefined}
      />
    </label>
  );
}
