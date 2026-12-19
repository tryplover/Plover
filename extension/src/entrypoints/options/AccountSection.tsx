import { useCommand } from "@/ui/hooks/useCommand";
import { Section, Toggle } from "./fields";
import type { SectionProps } from "./sections";

function SignedInRow({
  needsSignIn,
  onSignOut,
}: {
  needsSignIn: boolean;
  onSignOut: () => void;
}) {
  if (needsSignIn) {
    return (
      <span className="settings-text">
        <span className="settings-title">Not signed in</span>
        <span className="settings-sub">Sign in from the Plover popup.</span>
      </span>
    );
  }
  return (
    <>
      <span className="settings-title">Signed in to Plover</span>
      <button
        type="button"
        className="plover-btn-secondary"
        onClick={onSignOut}
      >
        Sign out
      </button>
    </>
  );
}

export function AccountSection({
  settings,
  local,
  save,
  active,
}: SectionProps) {
  const { run, error } = useCommand();
  return (
    <Section id="account" title="Account" active={active}>
      <div className="settings-rows">
        <div className="settings-row">
          <SignedInRow
            needsSignIn={local.needsSignIn}
            onSignOut={() => void run({ type: "auth/signOut" })}
          />
        </div>
        <Toggle
          label="Share usage stats"
          description="Which features you use and when, never your tasks or sites."
          checked={settings.shareUsage}
          onChange={() => save({ shareUsage: !settings.shareUsage })}
        />
      </div>
      {error && <p role="alert">{error}</p>}
    </Section>
  );
}
