import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import { droppedPath, siteFromInput } from "@/features/blocking/domains";
import { Icon } from "@/ui/components/Icon";
import { useScrollEdges } from "@/ui/hooks/useScrollEdges";

export function BlockList({
  id,
  inputLabel,
  items,
  onChange,
  onAdd,
  suggestions = [],
  currentSite = null,
  emptyState,
  hint,
  limit,
  atLimit,
}: {
  id?: string;
  inputLabel: string;
  items: string[];
  onChange: (next: string[]) => void;
  onAdd?: (domain: string) => void;
  suggestions?: string[];
  currentSite?: string | null;
  emptyState?: ReactNode;
  hint?: string;
  limit?: number;
  atLimit?: ReactNode;
}) {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [notice, setNotice] = useState(false);
  const hintId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const removeRefs = useRef(new Map<string, HTMLButtonElement>());
  const focusAfter = useRef<{ domain: string | null } | null>(null);
  const full = limit !== undefined && items.length >= limit;
  const { ref: listRef, className: edgeClass } =
    useScrollEdges<HTMLUListElement>(items.length);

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

  function remove(index: number) {
    const domain = items[index];
    if (domain === undefined) return;
    focusAfter.current = {
      domain: items[index + 1] ?? items[index - 1] ?? null,
    };
    setNotice(false);
    setAnnouncement(`Removed ${domain}`);
    onChange(items.filter((entry) => entry !== domain));
  }

  function addDomain(domain: string, wholeSite = false) {
    if (full) return;
    onAdd?.(domain);
    setNotice(false);
    if (items.includes(domain)) {
      setAnnouncement(`${domain} is already on the list`);
    } else {
      focusAfter.current = { domain: null };
      setNotice(wholeSite);
      setAnnouncement(
        wholeSite
          ? `Added ${domain}: the whole site (Plover blocks by domain, not by page)`
          : `Added ${domain}`,
      );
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
    addDomain(domain, droppedPath(draft));
  }

  return (
    <>
      {items.length === 0 && emptyState}
      {items.length > 0 && (
        <ul
          ref={listRef}
          className={"plover-blocklist plover-scroll" + edgeClass}
        >
          {items.map((domain, index) => {
            const locked = limit !== undefined && index >= limit;
            return (
              <li
                key={domain}
                className={locked ? "plover-blocklist-locked" : undefined}
              >
                <span>
                  {locked && <Icon name="lock" size={16} />}
                  {domain}
                  {locked && (
                    <span className="plover-sr">
                      {" "}
                      (not blocked on the free plan)
                    </span>
                  )}
                </span>
                <button
                  ref={(el) => {
                    if (el) removeRefs.current.set(domain, el);
                    else removeRefs.current.delete(domain);
                  }}
                  type="button"
                  className="plover-btn-secondary"
                  aria-label={`Remove ${domain}`}
                  onClick={() => remove(index)}
                >
                  Remove
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {hint && (
        <p className="plover-blocklist-hint" id={hintId}>
          {hint}
        </p>
      )}
      {full ? (
        atLimit
      ) : (
        <>
          <div className="plover-row plover-blocklist-add">
            <input
              ref={inputRef}
              id={id}
              type="text"
              value={draft}
              aria-label={inputLabel}
              aria-describedby={hint ? hintId : undefined}
              placeholder="example.com"
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => event.key === "Enter" && addDraft()}
            />
            <button
              type="button"
              className="plover-btn-compact"
              onClick={addDraft}
            >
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
            <div className="plover-quick-add">
              <p className="plover-section-label">Quick add</p>
              <ul className="plover-chips" aria-label="Suggested sites">
                {suggestions.map((site) => (
                  <li key={site}>
                    <button
                      type="button"
                      className="plover-chip is-add"
                      aria-label={`Add ${site}`}
                      onClick={() => addDomain(site)}
                    >
                      <Icon name="plus" />
                      {site}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
      <p
        className={notice ? "plover-blocklist-hint" : "plover-sr"}
        role="status"
        aria-live="polite"
      >
        {announcement}
      </p>
    </>
  );
}
