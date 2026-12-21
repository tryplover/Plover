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

function placeFrame(
  wrapper: HTMLElement,
  corner: BuddyCorner,
  offset: number,
): void {
  const vertical = corner.startsWith("top") ? "top" : "bottom";
  const horizontal = corner.endsWith("left") ? "left" : "right";
  wrapper.style.top = "auto";
  wrapper.style.bottom = "auto";
  wrapper.style.left = "auto";
  wrapper.style.right = "auto";
  wrapper.style[vertical] = `${offset}px`;
  wrapper.style[horizontal] = `${MARGIN}px`;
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
  iframe.style.height = `${content}px`;
  iframe.style.transformOrigin = `${vertical} ${horizontal}`;
  iframe.style.transform = scale < 1 ? `scale(${scale})` : "none";
}

function colorSchemeFor(theme: Theme): string {
  return theme === "system" ? "light dark" : theme;
}

const WRAPPER_STYLE = {
  position: "fixed",
  zIndex: "2147483647",
  display: "none",
  boxSizing: "border-box",
  margin: "0",
  padding: "0",
  border: "0",
  outline: "0",
  background: "transparent",
  width: "auto",
  height: "auto",
  minWidth: "0",
  maxWidth: "none",
  minHeight: "0",
  maxHeight: "none",
  pointerEvents: "none",
};

const IFRAME_STYLE = {
  display: "block",
  boxSizing: "border-box",
  margin: "0",
  padding: "0",
  minWidth: "0",
  maxWidth: "none",
  minHeight: "0",
  maxHeight: "none",
  width: `${PANEL_WIDTH}px`,
  border: "0",
  outline: "0",
  background: "transparent",
  filter: "drop-shadow(0 4px 12px rgba(0, 0, 0, 0.18))",
  pointerEvents: "auto",
};

function styleFrame(
  wrapper: HTMLElement,
  iframe: HTMLIFrameElement,
  height: number,
): void {
  Object.assign(wrapper.style, WRAPPER_STYLE);
  iframe.title = "Plover";
  Object.assign(iframe.style, IFRAME_STYLE, { height: `${height}px` });
}

function createStyledFrame(ctx: ContentScriptContext, height: number) {
  return createIframeUi(ctx, {
    page: "/panel.html",
    position: "inline",
    anchor: "html",
    onMount: (wrapper, iframe) => styleFrame(wrapper, iframe, height),
  });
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

export function createPanelFrame(
  ctx: ContentScriptContext,
): PanelFrame & { remove(): void } {
  const frame = createStyledFrame(ctx, DEFAULT_PANEL_HEIGHT);
  const layout = initialLayout();
  let mounted = false;
  const apply = fitToWindow(frame.iframe, layout);
  window.addEventListener("resize", apply);
  return {
    show(corner, size) {
      if (!mounted) frame.mount();
      mounted = true;
      layout.corner = corner;
      layout.offset = panelOffset(size, MARGIN, GAP, MENU_HEIGHT);
      apply();
      placeFrame(frame.wrapper, corner, layout.offset);
      frame.wrapper.style.display = "block";
    },
    setTheme(theme) {
      frame.iframe.style.colorScheme = colorSchemeFor(theme);
    },
    hide() {
      frame.wrapper.style.display = "none";
    },
    setContentHeight(px) {
      layout.content = px;
      scaleFrame(frame.iframe, layout);
    },
    frameWindow: () => (mounted ? frame.iframe.contentWindow : null),
    frameElement: () => (mounted ? frame.iframe : null),
    remove() {
      window.removeEventListener("resize", apply);
      frame.remove();
      mounted = false;
    },
  };
}
