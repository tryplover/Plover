const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";

export type GoogleIdTokenRedirect =
  | { idToken: string }
  | { error: string }
  | { cancelled: true };

export function googleSignInUrl(
  clientId: string,
  redirectUri: string,
  hashedNonce: string,
): string {
  const url = new URL(AUTH_URL);
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("response_type", "id_token");
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("nonce", hashedNonce);
  url.searchParams.set("prompt", "select_account");
  return url.toString();
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

export async function makeNonce(): Promise<{ raw: string; hashed: string }> {
  const raw = toHex(crypto.getRandomValues(new Uint8Array(32)));
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(raw),
  );
  return { raw, hashed: toHex(new Uint8Array(digest)) };
}

export function parseIdTokenRedirect(
  returned: string | undefined,
): GoogleIdTokenRedirect {
  if (!returned) return { cancelled: true };
  const url = new URL(returned);
  const params = new URLSearchParams(url.search);
  new URLSearchParams(url.hash.slice(1)).forEach((value, key) => {
    params.set(key, value);
  });
  const idToken = params.get("id_token");
  if (idToken) return { idToken };
  const error = params.get("error_description") || params.get("error");
  if (error && params.get("error") !== "access_denied") return { error };
  return { cancelled: true };
}
