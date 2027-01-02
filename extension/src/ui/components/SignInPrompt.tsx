import type { PanelView } from "@/ui/components/NavBar";

const PROMPTS = {
  tasks: "Sign in to save and start tasks.",
  blocking: "Sign in to turn on Focus mode.",
} as const;

export function SignInPrompt({
  view,
  onSignIn,
}: {
  view: Extract<PanelView, keyof typeof PROMPTS>;
  onSignIn: () => void;
}) {
  return (
    <div className="plover-banner plover-signin-prompt">
      <p className="plover-banner__text">{PROMPTS[view]}</p>
      <button type="button" className="plover-btn-brand" onClick={onSignIn}>
        Sign in
      </button>
    </div>
  );
}
