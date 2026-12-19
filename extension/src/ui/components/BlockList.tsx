import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode, RefObject } from "react";
import { droppedPath, siteFromInput } from "@/features/blocking/domains";
import { Icon } from "@/ui/components/Icon";
import { useScrollEdges } from "@/ui/hooks/useScrollEdges";

function neighbourOf(items: string[], index: number): string | null {
  return items[index + 1] ?? items[index - 1] ?? null;
}

function addedAnnouncement(domain: string, wholeSite: boolean): string {
  return wholeSite
    ? `Added ${domain}: the whole site (Plover blocks by domain, not by page)`
    : `Added ${domain}`;
}

function useBlockListFocus(id: string | undefined, items: string[]) {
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

  const focusAfterChange = (domain: string | null) => {
    focusAfter.current = { domain };
  };
  return { inputRef, removeRefs, focusAfterChange };
}

function useAnnouncement() {
  const [text, setText] = useState("");
  const [isNotice, setIsNotice] = useState(false);
  return {
    text,
    isNotice,
    announce(next: string, asNotice = false) {
      setText(next);
      setIsNotice(asNotice);
    },
  };
}

function useDraft(addDomain: (domain: string, wholeSite: boolean) => void) {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);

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

  return { draft, setDraft, error, addDraft };
}

function useBlockListState(props: BlockListProps) {
  const { items, limit, onChange, onAdd } = props;
  const announcement = useAnnouncement();
  const { inputRef, removeRefs, focusAfterChange } = useBlockListFocus(
    props.id,
    items,
  );
  const full = limit !== undefined && items.length >= limit;

  function remove(index: number) {
    const domain = items[index];
    if (domain === undefined) return;
    focusAfterChange(neighbourOf(items, index));
    announcement.announce(`Removed ${domain}`);
    onChange(items.filter((entry) => entry !== domain));
  }

  function addDomain(domain: string, wholeSite = false) {
    if (full) return;
    onAdd?.(domain);
    if (items.includes(domain)) {
      announcement.announce(`${domain} is already on the list`);
      return;
    }
    focusAfterChange(null);
    announcement.announce(addedAnnouncement(domain, wholeSite), wholeSite);
    onChange([...items, domain]);
  }

  const draftState = useDraft(addDomain);

  return {
    ...draftState,
    announcement,
    full,
    inputRef,
    removeRefs,
    remove,
    addDomain,
  };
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

function BlockItems({
  items,
  limit,
  removeRefs,
  onRemove,
}: {
  items: string[];
  limit?: number;
  removeRefs: RefObject<Map<string, HTMLButtonElement>>;
  onRemove: (index: number) => void;
}) {
  const { ref: listRef, className: edgeClass } =
    useScrollEdges<HTMLUListElement>(items.length);
  return (
    <ul ref={listRef} className={"plover-blocklist plover-scroll" + edgeClass}>
      {items.map((domain, index) => (
        <BlockItem
          key={domain}
          domain={domain}
          locked={limit !== undefined && index >= limit}
          removeRefs={removeRefs}
          onRemove={() => onRemove(index)}
        />
      ))}
    </ul>
  );
}

function QuickAdd({
  suggestions,
  onAdd,
}: {
  suggestions: string[];
  onAdd: (site: string) => void;
}) {
  return (
    <div className="plover-quick-add">
      <p className="plover-section-label">Quick add</p>
      <ul className="plover-chips" aria-label="Suggested sites">
        {suggestions.map((site) => (
          <li key={site}>
            <button
              type="button"
              className="plover-chip is-add"
              aria-label={`Add ${site}`}
              onClick={() => onAdd(site)}
            >
              <Icon name="plus" />
              {site}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function AddRow({
  id,
  inputLabel,
  hintId,
  hasHint,
  draft,
  inputRef,
  onDraft,
  onAdd,
}: {
  id?: string;
  inputLabel: string;
  hintId: string;
  hasHint: boolean;
  draft: string;
  inputRef: RefObject<HTMLInputElement | null>;
  onDraft: (next: string) => void;
  onAdd: () => void;
}) {
  return (
    <div className="plover-row plover-blocklist-add">
      <input
        ref={inputRef}
        id={id}
        type="text"
        value={draft}
        aria-label={inputLabel}
        aria-describedby={hasHint ? hintId : undefined}
        placeholder="example.com"
        onChange={(event) => onDraft(event.target.value)}
        onKeyDown={(event) => event.key === "Enter" && onAdd()}
      />
      <button type="button" className="plover-btn-compact" onClick={onAdd}>
        Add
      </button>
    </div>
  );
}

type BlockListState = ReturnType<typeof useBlockListState>;

function AddControls({
  state,
  currentSite,
  suggestions,
  ...rowProps
}: {
  id?: string;
  inputLabel: string;
  hintId: string;
  hasHint: boolean;
  state: BlockListState;
  currentSite: string | null;
  suggestions: string[];
}) {
  return (
    <>
      <AddRow
        {...rowProps}
        draft={state.draft}
        inputRef={state.inputRef}
        onDraft={state.setDraft}
        onAdd={state.addDraft}
      />
      {state.error && <p role="alert">{state.error}</p>}
      {currentSite && (
        <button
          type="button"
          className="plover-btn-add"
          onClick={() => state.addDomain(currentSite)}
        >
          <Icon name="plus" />
          Block {currentSite}
        </button>
      )}
      {suggestions.length > 0 && (
        <QuickAdd suggestions={suggestions} onAdd={state.addDomain} />
      )}
    </>
  );
}

function ListAndHint({
  items,
  limit,
  emptyState,
  hint,
  hintId,
  removeRefs,
  onRemove,
}: {
  items: string[];
  limit?: number;
  emptyState?: ReactNode;
  hint?: string;
  hintId: string;
  removeRefs: RefObject<Map<string, HTMLButtonElement>>;
  onRemove: (index: number) => void;
}) {
  return (
    <>
      {items.length === 0 ? (
        emptyState
      ) : (
        <BlockItems
          items={items}
          limit={limit}
          removeRefs={removeRefs}
          onRemove={onRemove}
        />
      )}
      {hint && (
        <p className="plover-blocklist-hint" id={hintId}>
          {hint}
        </p>
      )}
    </>
  );
}

interface BlockListProps {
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
}

function Announcer({ text, isNotice }: { text: string; isNotice: boolean }) {
  return (
    <p
      className={isNotice ? "plover-blocklist-hint" : "plover-sr"}
      role="status"
      aria-live="polite"
    >
      {text}
    </p>
  );
}

export function BlockList({
  suggestions = [],
  currentSite = null,
  ...props
}: BlockListProps) {
  const { id, inputLabel, items, emptyState, hint, limit, atLimit } = props;
  const hintId = useId();
  const state = useBlockListState(props);

  return (
    <>
      <ListAndHint
        items={items}
        limit={limit}
        emptyState={emptyState}
        hint={hint}
        hintId={hintId}
        removeRefs={state.removeRefs}
        onRemove={state.remove}
      />
      {state.full ? (
        atLimit
      ) : (
        <AddControls
          id={id}
          inputLabel={inputLabel}
          hintId={hintId}
          hasHint={Boolean(hint)}
          state={state}
          currentSite={currentSite}
          suggestions={suggestions}
        />
      )}
      <Announcer
        text={state.announcement.text}
        isNotice={state.announcement.isNotice}
      />
    </>
  );
}
