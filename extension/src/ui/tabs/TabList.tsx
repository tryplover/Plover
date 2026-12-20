import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { tabKeyTarget } from "./tab-keys";

export interface TabItem<T extends string> {
  value: T;
  label: ReactNode;
}

export interface TabListProps<T extends string> {
  items: readonly TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  idFor?: (value: T) => string;
  panelId?: string;
  className?: string;
  tabClassName?: string;
}

function useTabKeys<T extends string>({
  items,
  onChange,
  idFor,
}: Pick<TabListProps<T>, "items" | "onChange" | "idFor">) {
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const setTabRef = (index: number) => (element: HTMLButtonElement | null) => {
    tabRefs.current[index] = element;
  };
  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const next = tabKeyTarget(event.key, index, items.length);
    const target = next === null ? undefined : items[next];
    if (!target || next === null) return;
    event.preventDefault();
    onChange(target.value);
    const targetId = idFor?.(target.value);
    const element = targetId
      ? document.getElementById(targetId)
      : tabRefs.current[next];
    element?.focus();
  }
  return { setTabRef, onKeyDown };
}

export function TabList<T extends string>(props: TabListProps<T>) {
  const { items, value, onChange, label, idFor, panelId } = props;
  const { setTabRef, onKeyDown } = useTabKeys(props);
  return (
    <div role="tablist" aria-label={label} className={props.className}>
      {items.map((item, index) => (
        <button
          key={item.value}
          ref={setTabRef(index)}
          type="button"
          role="tab"
          id={idFor?.(item.value)}
          aria-selected={value === item.value}
          aria-controls={panelId}
          tabIndex={value === item.value ? 0 : -1}
          className={props.tabClassName}
          onClick={() => onChange(item.value)}
          onKeyDown={(event) => onKeyDown(event, index)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
