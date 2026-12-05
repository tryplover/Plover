import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { siteFromInput } from "@/features/blocking/domains";
import { Icon } from "@/ui/components/Icon";

export function BlockList({
  id,
  inputLabel,
  items,
  onChange,
  onAdd,
  suggestions = [],
  currentSite = null,
  emptyState,
}: {
  id?: string;
  inputLabel: string;
  items: string[];
  onChange: (next: string[]) => void;
  onAdd?: (domain: string) => void;
  suggestions?: string[];
  currentSite?: string | null;
  emptyState?: ReactNode;
}) {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const removeRefs = useRef(new Map<string, HTMLButtonElement>());
  const focusAfter = useRef<{ domain: string | null } | null>(null);

  useEffect(() => {
    if (id && location.hash === `#${id}`) {
      inputRef.current?.scrollIntoView({ block: "center" });
      inputRef.current?.focus();
    }
  }, [id]);

  useEffect(() => {
    const target = focusAfter.current;
    if (!target) return;
    focusAfter.current = null;
    const next = target.domain ? removeRefs.current.get(target.domain) : null;
    (next ?? inputRef.current)?.focus();
  }, [items]);

  function remove(i: number) {
    const domain = items[i];
    if (domain === undefined) return;
    focusAfter.current = { domain: items[i + 1] ?? items[i - 1] ?? null };
    setAnnouncement(`Removed ${domain}`);
    onChange(items.filter((x) => x !== domain));
  }

  function addDomain(domain: string) {
    onAdd?.(domain);
    if (items.includes(domain)) {
      setAnnouncement(`${domain} is already on the list`);
    } else {
      focusAfter.current = { domain: null };
      setAnnouncement(`Added ${domain}`);
      onChange([...items, domain]);
    }
  }

  function addDraft() {
    const domain = siteFromInput(draft);
    if (!domain) {
      setError("Enter a site like youtube or example.com");
      return;
    }
    setError(null);
    setDraft("");
    addDomain(domain);
  }

  return (
    <>
      {items.length === 0 && emptyState}
      {items.length > 0 && (
        <ul className="plover-blocklist">
          {items.map((d, i) => (
            <li key={d}>
              <span>{d}</span>
              <button
                ref={(el) => {
                  if (el) removeRefs.current.set(d, el);
                  else removeRefs.current.delete(d);
                }}
                type="button"
                className="plover-btn-secondary"
                aria-label={`Remove ${d}`}
                onClick={() => remove(i)}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="plover-row plover-blocklist-add">
        <input
          ref={inputRef}
          id={id}
          type="text"
          value={draft}
          aria-label={inputLabel}
          placeholder="e.g. youtube.com"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && addDraft()}
        />
        <button type="button" onClick={addDraft}>
          Add
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {currentSite && (
        <button
          type="button"
          className="plover-btn-add"
          onClick={() => addDomain(currentSite)}
        >
          <Icon name="plus" />
          Block {currentSite}
        </button>
      )}
      {suggestions.length > 0 && (
        <ul className="plover-chips" aria-label="Suggested sites">
          {suggestions.map((site) => (
            <li key={site}>
              <button
                type="button"
                className="plover-chip"
                aria-label={`Add ${site}`}
                onClick={() => addDomain(site)}
              >
                {site}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="plover-sr" role="status" aria-live="polite">
        {announcement}
      </p>
    </>
  );
}
