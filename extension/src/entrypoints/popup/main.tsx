import { createRoot } from "react-dom/client";
import { sendCommand } from "@/shared/messages";
import { Panel } from "@/ui/components/Panel";
import { applyStoredTheme } from "@/ui/theme";
import "@/ui/base.css";

applyStoredTheme();
void sendCommand({ type: "usage/opened", surface: "popup" });
const root = document.getElementById("root");
if (root) {
  createRoot(root).render(<Panel surface="popup" />);
}
