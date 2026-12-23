import { createRoot } from "react-dom/client";
import {
  PANEL_CLOSE_MESSAGE,
  PANEL_HEIGHT_MESSAGE,
  isCloseKey,
  isPanelSpaceMessage,
} from "@/features/buddy/panel-dismiss";
import { sendCommand } from "@/shared/messages";
import { Panel } from "@/ui/components/Panel";
import { applyStoredTheme } from "@/ui/theme";
import "@/ui/base.css";
import "./panel.css";

const BIRD_MIN_SPACE = 500;

applyStoredTheme();
void sendCommand({ type: "usage/opened", surface: "panel" });
window.addEventListener("keydown", (event) => {
  if (isCloseKey(event.key) && window.parent !== window)
    window.parent.postMessage({ type: PANEL_CLOSE_MESSAGE }, "*");
});
window.addEventListener("message", (event) => {
  if (!isPanelSpaceMessage(event.data, event.source, window.parent)) return;
  const { height } = event.data;
  const page = document.documentElement;
  page.style.setProperty("--panel-space", `${height}px`);
  // Not a height media query: hiding the bird shrinks this frame, so it would never come back.
  page.classList.toggle("is-short", height < BIRD_MIN_SPACE);
});
const root = document.getElementById("root");
if (root) {
  createRoot(root).render(<Panel surface="buddy" />);
  if (window.parent !== window) {
    const report = () => {
      if (root.querySelector('[aria-busy="true"]')) return;
      window.parent.postMessage(
        {
          type: PANEL_HEIGHT_MESSAGE,
          height: Math.ceil(root.getBoundingClientRect().height),
        },
        "*",
      );
    };
    new ResizeObserver(report).observe(root);
    report();
  }
}
