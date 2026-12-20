import { Button } from "@/ui/buttons/Button";
import { useCommand } from "@/ui/hooks/useCommand";
import { Section, Toggle } from "./fields";
import { SettingsRow, SettingsRows, SettingsText } from "./rows";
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
      <SettingsText
        title="Not signed in"
        sub="Sign in from the Plover popup."
      />
    );
  }
  return (
    <>
      <span className="settings-title">Signed in to Plover</span>
      <Button variant="secondary" onClick={onSignOut}>
        Sign out
      </Button>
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
      <SettingsRows>
        <SettingsRow>
          <SignedInRow
            needsSignIn={local.needsSignIn}
            onSignOut={() => void run({ type: "auth/signOut" })}
          />
        </SettingsRow>
        <Toggle
          label="Share usage stats"
          description="Which features you use and when, never your tasks or sites."
          checked={settings.shareUsage}
          onChange={() => save({ shareUsage: !settings.shareUsage })}
        />
      </SettingsRows>
      {error && <p role="alert">{error}</p>}
    </Section>
  );
}
