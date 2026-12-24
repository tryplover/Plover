import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode, RefObject } from "react";
import { droppedPath, siteFromInput } from "@/features/blocking/domains";
import { BlockItems, HELD_NOTE } from "@/ui/components/BlockItems";
import { Icon } from "@/ui/components/Icon";

function neighbourOf(items: string[], index: number): string | null {
  return items[index + 1] ?? items[index - 1] ?? null;
}

function addedAnnouncement(domain: string, wholeSite: boolean): string {
  return wholeSite
    ? `Added ${domain}: the whole site (Plover blocks by domain, not by page)`
    : `Added ${domain}`;
}

function removedAnnouncement(domain: string, staysBlocked: boolean): string {
  return staysBlocked
    ? `Removed ${domain}. ${HELD_NOTE}.`
    : `Removed ${domain}`;
}

function useBlockListFocus(id: string | undefined, items: string[]) {
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const removeRefs = useRef(new Map<string, HTMLButtonElement>());
  const focusAfter = useRef<{ domain: string | null } | null>(null);

  useEffect(() => {
    if (id && location.hash === `#${id}`) inputRef.current?.focus();
  }, [id]);

  useEffect(() => {
    const target = focusAfter.current;
    if (!target) return;
    focusAfter.current = null;
    const next = target.domain ? removeRefs.current.get(target.domain) : null;
    (next ?? inputRef.current ?? document.getElementById(listId))?.focus();
  }, [items, listId]);

  const focusAfterChange = (domain: string | null) => {
    focusAfter.current = { domain };
  };
  return { listId, inputRef, removeRefs, focusAfterChange };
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
  const { items, limit, onChange, onAdd, staysBlocked } = props;
  const announcement = useAnnouncement();
  const { focusAfterChange, ...refs } = useBlockListFocus(props.id, items);
  const full = limit !== undefined && items.length >= limit;

  function remove(index: number) {
    const domain = items[index];
    if (domain === undefined) return;
    focusAfterChange(neighbourOf(items, index));
    announcement.announce(
      removedAnnouncement(domain, staysBlocked?.(domain) ?? false),
    );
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
    ...refs,
    announcement,
    full,
    remove,
    addDomain,
  };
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

interface BlockListProps {
  id?: string;
  inputLabel: string;
  items: string[];
  /** Removed from the list but still blocked until focus ends. */
  held?: string[];
  staysBlocked?: (domain: string) => boolean;
  onChange: (next: string[]) => void;
  onAdd?: (domain: string) => void;
  suggestions?: string[];
  currentSite?: string | null;
  emptyState?: ReactNode;
  hint?: string;
  limit?: number;
  atLimit?: ReactNode;
}

function Hint({ id, text }: { id: string; text: string }) {
  return (
    <p className="plover-blocklist-hint" id={id}>
      {text}
    </p>
  );
}

function Announcer({
  announcement: { text, isNotice },
}: {
  announcement: { text: string; isNotice: boolean };
}) {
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
  const { items, held = [], emptyState, hint, limit, atLimit } = props;
  const hintId = useId();
  const state = useBlockListState(props);

  return (
    <>
      {items.length + held.length === 0 ? (
        emptyState
      ) : (
        <BlockItems
          listId={state.listId}
          items={items}
          held={held}
          limit={limit}
          removeRefs={state.removeRefs}
          onRemove={state.remove}
        />
      )}
      {hint && <Hint id={hintId} text={hint} />}
      {state.full ? (
        atLimit
      ) : (
        <AddControls
          id={props.id}
          inputLabel={props.inputLabel}
          hintId={hintId}
          hasHint={Boolean(hint)}
          state={state}
          currentSite={currentSite}
          suggestions={suggestions}
        />
      )}
      <Announcer announcement={state.announcement} />
    </>
  );
}
