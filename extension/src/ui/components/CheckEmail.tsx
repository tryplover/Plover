import { useState, type ElementType } from "react";
import { sendCommand } from "@/shared/messages";
import { useClock } from "@/ui/hooks/useClock";

const RESEND_SECONDS = 60;

export function CheckEmail({
  card,
  Heading,
  email,
  onBack,
}: {
  card: boolean;
  Heading: ElementType;
  email: string;
  onBack: () => void;
}) {
  return (
    <div className="signin signin-confirmation">
      <div className={card ? "plover-card" : "signin"}>
        <div className="signin-confirmation-copy" role="status">
          <Heading className="plover-card-title" tabIndex={-1}>
            Check your email
          </Heading>
          <p>
            We sent a confirmation link to <strong>{email}</strong>
          </p>
          <p>Open the link, then sign in here.</p>
          <hr className="plover-divider" />
          <p className="signin-muted">
            Can’t find it? Check Spam or Junk for a message from
            noreply@tryplover.com.
          </p>
        </div>
        <button type="button" className="plover-btn-brand" onClick={onBack}>
          Back to sign in
        </button>
        <ResendEmail email={email} />
      </div>
    </div>
  );
}

function ResendEmail({ email }: { email: string }) {
  const now = useClock();
  const [sentAt, setSentAt] = useState(now);
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">(
    "idle",
  );
  const elapsed = Math.max(0, Math.floor((now - sentAt) / 1000));
  const remaining = RESEND_SECONDS - elapsed;
  const disabled = remaining > 0 || status === "sending";

  async function resend() {
    setStatus("sending");
    const result = await sendCommand({
      type: "auth/resendConfirmation",
      email,
    });
    setSentAt(Date.now());
    setStatus(result.ok ? "sent" : "error");
  }

  return (
    <>
      <button
        type="button"
        className="plover-btn-secondary"
        disabled={disabled}
        onClick={() => void resend()}
      >
        Resend email{remaining > 0 && ` (${remaining}s)`}
      </button>
      {status === "sent" && <p role="status">Confirmation email sent.</p>}
      {status === "error" && (
        <p role="alert">We couldn’t resend the email. Try again in a minute.</p>
      )}
    </>
  );
}
