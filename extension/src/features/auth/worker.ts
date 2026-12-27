import { browser } from "wxt/browser";
import { getSupabase } from "@/features/auth/supabase";
import type { Command, CommandResult } from "@/shared/messages";
import { setLocal } from "@/shared/storage";
import { sessionKeys } from "@/features/auth/session";
import { FREE_PLAN } from "@/features/plan/limits";
import { refreshPlan, storePlan } from "@/features/plan/worker";
import {
  googleSignInUrl,
  makeNonce,
  parseIdTokenRedirect,
} from "@/features/auth/google";
import { RESET_PASSWORD_URL } from "@/shared/links";
import { registerHandler } from "@/worker/controller";
import { flushUsage } from "@/features/usage/worker";
import { enqueue } from "@/worker/queue";

async function signedIn(): Promise<CommandResult> {
  await enqueue(() => setLocal({ needsSignIn: false }));
  void flushUsage();
  await refreshPlan();
  return { ok: true };
}

async function signInWithGoogle(): Promise<CommandResult> {
  const nonce = await makeNonce();
  let returned: string | undefined;
  try {
    returned = await browser.identity.launchWebAuthFlow({
      url: googleSignInUrl(
        import.meta.env.WXT_GOOGLE_CLIENT_ID ?? "",
        browser.identity.getRedirectURL(),
        nonce.hashed,
      ),
      interactive: true,
    });
  } catch {
    return { ok: false, error: "Sign-in was cancelled" };
  }
  const redirect = parseIdTokenRedirect(returned);
  if ("cancelled" in redirect) {
    return { ok: false, error: "Sign-in was cancelled" };
  }
  if ("error" in redirect) return { ok: false, error: redirect.error };
  const { error } = await getSupabase().auth.signInWithIdToken({
    provider: "google",
    token: redirect.idToken,
    nonce: nonce.raw,
  });
  return error ? { ok: false, error: error.message } : signedIn();
}

async function signInWithPassword(
  cmd: Extract<Command, { type: "auth/password" }>,
): Promise<CommandResult> {
  const credentials = { email: cmd.email, password: cmd.password };
  if (cmd.mode === "signIn") {
    const { error } = await getSupabase().auth.signInWithPassword(credentials);
    return error ? { ok: false, error: error.message } : signedIn();
  }
  const { data, error } = await getSupabase().auth.signUp(credentials);
  if (error) return { ok: false, error: error.message };
  if (!data.session) return { ok: true, data: { confirmEmail: true } };
  return signedIn();
}

async function signInWithHandoff(
  cmd: Extract<Command, { type: "auth/handoff" }>,
): Promise<CommandResult> {
  const { error } = await getSupabase().auth.verifyOtp({
    token_hash: cmd.tokenHash,
    type: "magiclink",
  });
  return error ? { ok: false, error: error.message } : signedIn();
}

async function resendConfirmation(
  command: Extract<Command, { type: "auth/resendConfirmation" }>,
): Promise<CommandResult> {
  const { error } = await getSupabase().auth.resend({
    type: "signup",
    email: command.email,
  });
  return error ? { ok: false, error: error.message } : { ok: true };
}

async function sendPasswordReset(
  cmd: Extract<Command, { type: "auth/resetPassword" }>,
): Promise<CommandResult> {
  const { error } = await getSupabase().auth.resetPasswordForEmail(cmd.email, {
    redirectTo: RESET_PASSWORD_URL,
  });
  return error ? { ok: false, error: error.message } : { ok: true };
}

async function signOut(): Promise<CommandResult> {
  try {
    await getSupabase().auth.signOut();
  } catch {
    /* offline: local session is cleared below regardless */
  }
  return enqueue(async () => {
    await browser.storage.local.remove(await sessionKeys());
    await setLocal({ needsSignIn: true });
    await storePlan(FREE_PLAN);
    return { ok: true };
  });
}

export function registerAuthHandlers(): void {
  registerHandler("auth/google", signInWithGoogle);
  registerHandler("auth/password", signInWithPassword);
  registerHandler("auth/handoff", signInWithHandoff);
  registerHandler("auth/resendConfirmation", resendConfirmation);
  registerHandler("auth/resetPassword", sendPasswordReset);
  registerHandler("auth/signOut", signOut);
}
