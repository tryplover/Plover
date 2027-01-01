import { createRoot } from "react-dom/client";
import { BuddyApp } from "./BuddyView";
import { createPanelFrame } from "./panel-frame";
import "./buddy.css";

export default defineContentScript({
  registration: "runtime",
  cssInjectionMode: "ui",
  async main(ctx) {
    const panel = createPanelFrame(ctx);
    const onExtensionGone = () => ctx.notifyInvalidated();

    const ui = await createShadowRootUi(ctx, {
      name: "plover-buddy",
      position: "overlay",
      zIndex: 2147483647,
      mode: "closed",
      onMount: (container, _shadow, host) => {
        const root = createRoot(container);
        root.render(
          <BuddyApp
            panel={panel}
            hostEl={host}
            onExtensionGone={onExtensionGone}
          />,
        );
        return root;
      },
      onRemove: (root) => root?.unmount(),
    });
    // A second injection can replace this script while it loads its styles.
    if (ctx.isInvalid) return;
    ui.mount();
    ctx.onInvalidated(() => {
      ui.remove();
      panel.remove();
    });
  },
});
