import { useId } from "react";

export function ToggleRow({
  label,
  description,
  checked,
  onChange,
  className,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: () => void;
  className?: string;
}) {
  const id = useId();
  return (
    <label
      className={className ? `plover-toggle ${className}` : "plover-toggle"}
    >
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
        role="switch"
        checked={checked}
        aria-checked={checked}
        onChange={onChange}
        aria-labelledby={`${id}-label`}
        aria-describedby={description ? `${id}-desc` : undefined}
      />
    </label>
  );
}
