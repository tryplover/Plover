import {
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { clampWorkMinutes } from "@/features/plan/limits";
import type { LocalState, Settings } from "@/shared/types";
import { BlockingView } from "@/ui/components/BlockingView";
import { InkFilter } from "@/ui/components/InkFilter";
import { NavBar, VIEW_PANEL_ID, type PanelView } from "@/ui/components/NavBar";
import {
  derivePanelFacts,
  eyebrowFor,
  floorYFor,
  showHistoryTab,
  type PanelContext,
  type PanelSurface,
} from "@/ui/components/panel-layout";
import { InsightsView } from "@/ui/components/PanelInsightsView";
import { NowView, useNowUiState } from "@/ui/components/PanelNowView";
import { TasksView } from "@/ui/components/PanelTasksView";
import { floorPath } from "@/ui/components/Room";
import { SignInPrompt } from "@/ui/components/SignInPrompt";
import { Toast } from "@/ui/components/Toast";
import { usePanelAnnouncer } from "@/ui/components/usePanelAnnouncer";
import { usePanelToast } from "@/ui/components/usePanelToast";
import { usePanelCommand } from "@/ui/hooks/usePanelCommand";
import { useTaskDraft } from "@/ui/hooks/useTaskDraft";
import { useExtensionState } from "@/ui/hooks/useExtensionState";
import { useScrollEdges } from "@/ui/hooks/useScrollEdges";
import "./Panel.css";
import { openDraft } from "@/features/tasks/draft";

interface PanelReadyProps {
  surface: PanelSurface;
  local: LocalState;
  settings: Settings;
  now: number;
}

function usePanelArrival(
  idle: boolean,
  awaitingStart: boolean,
  setView: (view: PanelView) => void,
  onLeave: () => void,
) {
  const arrivalKey = `${idle}:${awaitingStart}`;
  const [prevArrival, setPrevArrival] = useState(arrivalKey);
  const [arrived, setArrived] = useState(true);
  if (prevArrival !== arrivalKey) {
    setPrevArrival(arrivalKey);
    setArrived(true);
  }
  const [prevIdle, setPrevIdle] = useState<boolean | null>(null);
  const [justStarted, setJustStarted] = useState(false);
  if (prevIdle !== idle) {
    setPrevIdle(idle);
    setJustStarted(prevIdle === true && !idle);
  }
  function select(next: PanelView) {
    onLeave();
    setArrived(false);
    setView(next);
  }
  return { arrived, justStarted, select };
}

function PanelTasks(props: {
  ctx: PanelContext;
  toast: ReturnType<typeof usePanelToast>;
  setView: (view: PanelView) => void;
}) {
  const { ctx, toast, setView } = props;
  return (
    <TasksView
      ctx={ctx}
      markDone={(task) => void toast.markDone(task)}
      deleteTask={(task) => void toast.deleteTask(task)}
      onStarted={() => setView("now")}
    />
  );
}

function PanelContent(props: {
  view: PanelView;
  ctx: PanelContext;
  toast: ReturnType<typeof usePanelToast>;
  setView: (view: PanelView) => void;
  arrival: ReturnType<typeof usePanelArrival>;
  nowUi: ReturnType<typeof useNowUiState>;
}) {
  const { view, ctx, toast, setView, arrival, nowUi } = props;
  if (view === "now")
    return (
      <NowView
        ui={nowUi}
        ctx={ctx}
        markDone={(task) => void toast.markDone(task)}
        arrived={arrival.arrived}
        justStarted={arrival.justStarted}
      />
    );
  if (view === "insights") return <InsightsView ctx={ctx} />;
  return (
    <>
      {ctx.local.needsSignIn && (
        <SignInPrompt
          view={view}
          onSignIn={() => {
            nowUi.setReauth(true);
            setView("now");
          }}
        />
      )}
      {view === "tasks" ? (
        <PanelTasks ctx={ctx} toast={toast} setView={setView} />
      ) : (
        <BlockingView ctx={ctx} />
      )}
    </>
  );
}

function SheetFloor({ y }: { y: number }) {
  return (
    <svg
      className="plover-floor"
      viewBox="0 0 360 1400"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path d={floorPath(y)} />
    </svg>
  );
}

// Check-ins and Start appear at the top on their own, so a scrolled panel would hide them.
function useScrollToPrompt(
  viewRef: RefObject<HTMLDivElement | null>,
  { checkInPending, awaitingStart }: LocalState["transient"],
) {
  useLayoutEffect(() => {
    if (checkInPending || awaitingStart) viewRef.current?.scrollTo(0, 0);
  }, [viewRef, checkInPending, awaitingStart]);
}

function PanelSheet(props: {
  ctx: PanelContext;
  activeView: PanelView;
  error: string;
  children: ReactNode;
}) {
  const { ctx, activeView, error, children } = props;
  const { surface, facts } = ctx;
  const popup = surface === "popup";
  const { ref: viewRef, className: edgeClass } = useScrollEdges<HTMLDivElement>(
    ctx.local,
  );
  useScrollToPrompt(viewRef, ctx.local.transient);
  return (
    <div className="plover-sheet">
      <SheetFloor y={floorYFor(surface, activeView, facts.idle)} />
      <div
        ref={viewRef}
        className={"plover-view" + (popup ? "" : ` plover-scroll${edgeClass}`)}
        id={VIEW_PANEL_ID}
        role={popup ? "tabpanel" : undefined}
        aria-labelledby={popup ? `plover-tab-${activeView}` : undefined}
      >
        {children}
        {error && <p role="alert">{error}</p>}
      </div>
    </div>
  );
}

function PanelNav(props: {
  ctx: PanelContext;
  activeView: PanelView;
  onView: (view: PanelView) => void;
}) {
  const { ctx, activeView, onView } = props;
  const { surface, local } = ctx;
  return (
    <NavBar
      view={surface === "popup" ? activeView : undefined}
      onView={onView}
      label={eyebrowFor(
        local.timer.phase,
        local.focus.on,
        local.transient.awaitingStart,
      )}
      showHistory={surface !== "popup" && showHistoryTab(local)}
      showSettings={!local.needsSignIn}
    />
  );
}

function PanelFrame(props: {
  ctx: PanelContext;
  activeView: PanelView;
  panelRef: RefObject<HTMLDivElement | null>;
  onView: (view: PanelView) => void;
  toast: ReturnType<typeof usePanelToast>;
  error: string;
  children: ReactNode;
}) {
  const { ctx, activeView, panelRef, onView, toast, error, children } = props;
  const { surface, facts, announcer } = ctx;
  const { toast: current } = toast;
  return (
    <div
      ref={panelRef}
      className={`plover-panel plover-surface-${surface}`}
      data-buddy={facts.buddy}
    >
      <InkFilter />
      <div className="plover-sr" role="status" aria-live="polite">
        {announcer.announcement}
      </div>
      <PanelNav ctx={ctx} activeView={activeView} onView={onView} />
      <PanelSheet ctx={ctx} activeView={activeView} error={error}>
        {children}
      </PanelSheet>
      {current && (
        <Toast
          key={current.id}
          message={current.message}
          actionLabel="Undo"
          onAction={() => void toast.undo(current.undo)}
          onDismiss={toast.dismiss}
        />
      )}
    </div>
  );
}

function usePanelContext(
  { surface, local, settings, now }: PanelReadyProps,
  activeView: PanelView,
  panelRef: RefObject<HTMLDivElement | null>,
) {
  const announcer = usePanelAnnouncer(local, activeView, panelRef);
  const { run, error, clearError } = usePanelCommand(activeView);
  const facts = derivePanelFacts(local, now);
  const taskDraft = useTaskDraft(!facts.idle || local.stopwatch !== null);
  const ctx: PanelContext = {
    surface,
    local,
    settings,
    now,
    workMinutes: clampWorkMinutes(local.plan.plan, settings.workMinutes),
    facts,
    run,
    announcer,
    taskDraft: {
      ...taskDraft,
      draft: openDraft(taskDraft.draft, local.tasks),
    },
  };
  return { ctx, error, clearError };
}

function PanelReady(props: PanelReadyProps) {
  const { surface, local } = props;
  const [view, setView] = useState<PanelView>("now");
  const panelRef = useRef<HTMLDivElement>(null);
  const activeView: PanelView = surface === "popup" ? view : "now";
  const { ctx, error, clearError } = usePanelContext(
    props,
    activeView,
    panelRef,
  );
  const { facts } = ctx;
  const toast = usePanelToast({
    ...ctx,
    activeView,
    idle: facts.idle,
    setView,
  });
  const nowUi = useNowUiState();
  const awaiting = local.transient.awaitingStart;
  const arrival = usePanelArrival(facts.idle, awaiting, setView, clearError);
  const onView = arrival.select;
  return (
    <PanelFrame {...{ ctx, activeView, panelRef, toast, error, onView }}>
      <PanelContent
        view={activeView}
        ctx={ctx}
        toast={toast}
        setView={setView}
        arrival={arrival}
        nowUi={nowUi}
      />
    </PanelFrame>
  );
}

export function Panel({ surface }: { surface: PanelSurface }) {
  const { local, settings, now, ready } = useExtensionState();
  if (!ready)
    return (
      <div
        className={`plover-panel plover-surface-${surface}`}
        aria-busy="true"
      />
    );
  return (
    <PanelReady surface={surface} local={local} settings={settings} now={now} />
  );
}
