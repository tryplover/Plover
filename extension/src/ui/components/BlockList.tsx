import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode, RefObject } from "react";
import { droppedPath, siteFromInput } from "@/features/blocking/domains";
import { BlockItems, HELD_NOTE } from "@/ui/components/BlockItems";
import type { SaveOutcome } from "@/ui/hooks/useSaveSettings";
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

const SAVE_ERRORS = {
  full: "Your list is full. Remove a site to add another.",
  failed: "I couldn't save that. Wait a moment and try again.",
} as const;

function useSave({ items, onChange }: BlockListProps) {
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(items);
  useEffect(() => {
    latest.current = items;
  }, [items]);
  async function save(
    change: (current: string[]) => string[],
  ): Promise<boolean> {
    const before = latest.current;
    latest.current = change(before);
    const outcome = await onChange(latest.current);
    if (outcome !== "saved") latest.current = before;
    setError(outcome === "saved" ? null : SAVE_ERRORS[outcome]);
    return outcome === "saved";
  }
  return { save, current: () => latest.current, error, setError };
}

function useDraft(
  addDomain: (domain: string, wholeSite: boolean) => Promise<boolean>,
  setError: (error: string | null) => void,
) {
  const [draft, setDraft] = useState("");

  async function addDraft() {
    const domain = siteFromInput(draft);
    if (!domain) {
      setError("Enter a site like youtube or example.com");
      return;
    }
    setError(null);
    if (await addDomain(domain, droppedPath(draft)))
      setDraft((current) => (current === draft ? "" : current));
  }

  return { draft, setDraft, addDraft };
}

function useBlockListState(props: BlockListProps) {
  const { items, limit, onAdd, staysBlocked } = props;
  const { save, current, error, setError } = useSave(props);
  const announcement = useAnnouncement();
  const { focusAfterChange, ...refs } = useBlockListFocus(props.id, items);
  const isFull = (sites: string[]) =>
    limit !== undefined && sites.length >= limit;
  const full = isFull(items);

  async function remove(index: number) {
    const domain = items[index];
    if (domain === undefined) return;
    focusAfterChange(neighbourOf(items, index));
    if (await save((sites) => sites.filter((entry) => entry !== domain)))
      announcement.announce(
        removedAnnouncement(domain, staysBlocked?.(domain) ?? false),
      );
  }

  async function addDomain(domain: string, wholeSite = false) {
    if (isFull(current())) return false;
    onAdd?.(domain);
    if (current().includes(domain)) {
      announcement.announce(`${domain} is already on the list`);
      return true;
    }
    focusAfterChange(null);
    if (!(await save((sites) => [...sites, domain]))) return false;
    announcement.announce(addedAnnouncement(domain, wholeSite), wholeSite);
    return true;
  }

  const draftState = useDraft(addDomain, setError);

  return {
    ...draftState,
    error,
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

function SaveError({ text }: { text: string | null }) {
  return text && <p role="alert">{text}</p>;
}

function CurrentSiteButton({
  site,
  onAdd,
}: {
  site: string;
  onAdd: () => void;
}) {
  return (
    <button type="button" className="plover-btn-add" onClick={onAdd}>
      <Icon name="plus" />
      Block {site}
    </button>
  );
}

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
        onAdd={() => void state.addDraft()}
      />
      <SaveError text={state.error} />
      {currentSite && (
        <CurrentSiteButton
          site={currentSite}
          onAdd={() => void state.addDomain(currentSite)}
        />
      )}
      {suggestions.length > 0 && (
        <QuickAdd
          suggestions={suggestions}
          onAdd={(site) => void state.addDomain(site)}
        />
      )}
    </>
  );
}

interface BlockListProps {
  id?: string;
  inputLabel: string;
  items: string[];
  held?: string[];
  staysBlocked?: (domain: string) => boolean;
  onChange: (next: string[]) => Promise<SaveOutcome>;
  onAdd?: (domain: string) => void;
  suggestions?: string[];
  currentSite?: string | null;
  emptyState?: ReactNode;
  hint?: string;
  limit?: number;
  isLocked?: (domain: string) => boolean;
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

function LimitReached({
  error,
  children,
}: {
  error: string | null;
  children: ReactNode;
}) {
  return (
    <>
      <SaveError text={error} />
      {children}
    </>
  );
}

export function BlockList({
  suggestions = [],
  currentSite = null,
  ...props
}: BlockListProps) {
  const { items, held = [], emptyState, hint, atLimit } = props;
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
          isLocked={props.isLocked}
          removeRefs={state.removeRefs}
          onRemove={(index) => void state.remove(index)}
        />
      )}
      {hint && <Hint id={hintId} text={hint} />}
      {state.full ? (
        <LimitReached error={state.error}>{atLimit}</LimitReached>
      ) : (
        <AddControls
          id={props.id}
          inputLabel={props.inputLabel}
          hintId={hintId}
          hasHint={Boolean(hint)}
          {...{ state, currentSite, suggestions }}
        />
      )}
      <Announcer announcement={state.announcement} />
    </>
  );
}
