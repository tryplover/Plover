import type { RefObject } from "react";
import { Icon } from "@/ui/components/Icon";
import { useScrollEdges } from "@/ui/hooks/useScrollEdges";

export const HELD_NOTE = "Blocked until focus ends";

export function BlockItems({
  listId,
  items,
  held,
  isLocked,
  removeRefs,
  onRemove,
}: {
  listId: string;
  items: string[];
  held: string[];
  isLocked?: (domain: string) => boolean;
  removeRefs: RefObject<Map<string, HTMLButtonElement>>;
  onRemove: (index: number) => void;
}) {
  const { ref: listRef, className: edgeClass } =
    useScrollEdges<HTMLUListElement>(items.length + held.length);
  return (
    <ul
      ref={listRef}
      id={listId}
      tabIndex={-1}
      className={"plover-blocklist plover-scroll" + edgeClass}
    >
      {items.map((domain, index) => (
        <BlockItem
          key={domain}
          domain={domain}
          locked={isLocked?.(domain) ?? false}
          removeRefs={removeRefs}
          onRemove={() => onRemove(index)}
        />
      ))}
      {held.map((domain) => (
        <HeldItem key={domain} domain={domain} />
      ))}
    </ul>
  );
}

function BlockItem({
  domain,
  locked,
  removeRefs,
  onRemove,
}: {
  domain: string;
  locked: boolean;
  removeRefs: RefObject<Map<string, HTMLButtonElement>>;
  onRemove: () => void;
}) {
  return (
    <li className={locked ? "plover-blocklist-locked" : undefined}>
      <span>
        {locked && <Icon name="lock" size={16} />}
        {domain}
        {locked && (
          <span className="plover-sr"> (not blocked on the free plan)</span>
        )}
      </span>
      <button
        ref={(button) => {
          if (button) removeRefs.current.set(domain, button);
          else removeRefs.current.delete(domain);
        }}
        type="button"
        className="plover-btn-secondary"
        aria-label={`Remove ${domain}`}
        onClick={onRemove}
      >
        Remove
      </button>
    </li>
  );
}

function HeldItem({ domain }: { domain: string }) {
  return (
    <li>
      <span>{domain}</span>
      <span className="plover-blocklist-held">{HELD_NOTE}</span>
    </li>
  );
}
