import { browser } from "wxt/browser";
import type { ContentScriptContext } from "wxt/utils/content-script-context";
import type { BuddyCorner, BuddySize, Theme } from "@/shared/types";
import { PANEL_SPACE_MESSAGE } from "@/features/buddy/panel-dismiss";
import {
  DEFAULT_PANEL_HEIGHT,
  panelScale,
  panelSpace,
} from "@/features/buddy/panel-height";
import { panelOffset } from "@/features/buddy/size";
import { GAP, MARGIN, MENU_HEIGHT } from "./layout";

const PANEL_WIDTH = 320;

export interface PanelFrame {
  show(corner: BuddyCorner, size: BuddySize): void;
  setTheme(theme: Theme): void;
  hide(): void;
  setContentHeight(px: number): void;
  frameWindow(): Window | null;
  frameElement(): HTMLIFrameElement | null;
}

// The wrapper and the iframe sit in the page's own document, so its "!important" rules reach them.
function pinStyles(element: HTMLElement, styles: Record<string, string>): void {
  for (const [name, value] of Object.entries(styles))
    element.style.setProperty(name, value, "important");
}

function placeFrame(
  wrapper: HTMLElement,
  corner: BuddyCorner,
  offset: number,
): void {
  const vertical = corner.startsWith("top") ? "top" : "bottom";
  const horizontal = corner.endsWith("left") ? "left" : "right";
  pinStyles(wrapper, {
    inset: "auto",
    [vertical]: `${offset}px`,
    [horizontal]: `${MARGIN}px`,
  });
}

interface PanelLayout {
  corner: BuddyCorner;
  content: number;
  offset: number;
}

function spaceFor({ offset }: PanelLayout): number {
  return panelSpace(window.innerHeight, offset, MARGIN);
}

// iframe.src is a per-session dynamic URL, which is not the panel document's origin.
const PANEL_ORIGIN = `chrome-extension://${browser.runtime.id}`;

function sendSpace(iframe: HTMLIFrameElement, height: number): void {
  iframe.contentWindow?.postMessage(
    { type: PANEL_SPACE_MESSAGE, height },
    PANEL_ORIGIN,
  );
}

function scaleFrame(iframe: HTMLIFrameElement, layout: PanelLayout): void {
  const { corner, content } = layout;
  const scale = panelScale(content, spaceFor(layout));
  const vertical = corner.startsWith("top") ? "top" : "bottom";
  const horizontal = corner.endsWith("left") ? "left" : "right";
  pinStyles(iframe, {
    inset: "auto",
    [vertical]: "0",
    [horizontal]: "0",
    height: `${content}px`,
    "transform-origin": `${vertical} ${horizontal}`,
    transform: scale < 1 ? `scale(${scale})` : "none",
  });
}

function colorSchemeFor(theme: Theme): string {
  return theme === "system" ? "light dark" : theme;
}

// No size of its own, so a page's "div::after" inside it cannot push the iframe away.
const WRAPPER_STYLE = {
  all: "initial",
  position: "fixed",
  "z-index": "2147483647",
  display: "none",
  "box-sizing": "border-box",
  margin: "0",
  padding: "0",
  border: "0",
  outline: "0",
  background: "transparent",
  width: "0",
  height: "0",
  "min-width": "0",
  "max-width": "none",
  "min-height": "0",
  "max-height": "none",
  "pointer-events": "none",
};

const IFRAME_STYLE = {
  all: "initial",
  position: "absolute",
  display: "block",
  "box-sizing": "border-box",
  margin: "0",
  padding: "0",
  "min-width": "0",
  "max-width": "none",
  "min-height": "0",
  "max-height": "none",
  width: `${PANEL_WIDTH}px`,
  border: "0",
  outline: "0",
  background: "transparent",
  filter: "drop-shadow(0 4px 12px rgba(0, 0, 0, 0.18))",
  "pointer-events": "auto",
};

function styleFrame(
  wrapper: HTMLElement,
  iframe: HTMLIFrameElement,
  height: number,
): void {
  pinStyles(wrapper, WRAPPER_STYLE);
  iframe.title = "Plover";
  pinStyles(iframe, { ...IFRAME_STYLE, height: `${height}px` });
}

function createStyledFrame(ctx: ContentScriptContext, height: number) {
  const frame = createIframeUi(ctx, {
    page: "/panel.html",
    position: "inline",
    anchor: "html",
  });
  styleFrame(frame.wrapper, frame.iframe, height);
  return frame;
}

function fitToWindow(
  iframe: HTMLIFrameElement,
  layout: PanelLayout,
): () => void {
  let loaded = false;
  const apply = () => {
    scaleFrame(iframe, layout);
    if (loaded) sendSpace(iframe, spaceFor(layout));
  };
  iframe.addEventListener("load", () => {
    loaded = true;
    apply();
  });
  return apply;
}

function initialLayout(): PanelLayout {
  return {
    corner: "bottom-right",
    content: DEFAULT_PANEL_HEIGHT,
    offset: panelOffset("medium", MARGIN, GAP, MENU_HEIGHT),
  };
}

function hideWhilePrinting(ctx: ContentScriptContext, wrapper: HTMLElement) {
  let shown = false;
  let printing = false;
  const update = () =>
    pinStyles(wrapper, { display: shown && !printing ? "block" : "none" });
  const setPrinting = (next: boolean) => {
    printing = next;
    update();
  };
  ctx.addEventListener(window, "beforeprint", () => setPrinting(true));
  ctx.addEventListener(window, "afterprint", () => setPrinting(false));
  return (next: boolean) => {
    shown = next;
    update();
  };
}

export function createPanelFrame(
  ctx: ContentScriptContext,
): PanelFrame & { remove(): void } {
  const frame = createStyledFrame(ctx, DEFAULT_PANEL_HEIGHT);
  const layout = initialLayout();
  let mounted = false;
  const apply = fitToWindow(frame.iframe, layout);
  const setShown = hideWhilePrinting(ctx, frame.wrapper);
  ctx.addEventListener(window, "resize", apply);
  return {
    show(corner, size) {
      if (!mounted) frame.mount();
      mounted = true;
      layout.corner = corner;
      layout.offset = panelOffset(size, MARGIN, GAP, MENU_HEIGHT);
      apply();
      placeFrame(frame.wrapper, corner, layout.offset);
      setShown(true);
    },
    setTheme(theme) {
      pinStyles(frame.iframe, { "color-scheme": colorSchemeFor(theme) });
    },
    hide() {
      setShown(false);
    },
    setContentHeight(px) {
      layout.content = px;
      scaleFrame(frame.iframe, layout);
    },
    frameWindow: () => (mounted ? frame.iframe.contentWindow : null),
    frameElement: () => (mounted ? frame.iframe : null),
    remove() {
      frame.remove();
      mounted = false;
    },
  };
}
