import { browser } from "wxt/browser";
import type { CalendarEvent } from "@/shared/types";
import { parseNumber, parseObject, parseString } from "@/shared/parse";
import { withTimeout } from "@/shared/with-timeout";
import { parseEvents } from "@/features/calendar/events";

const CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.readonly";
const EVENTS_URL =
  "https://www.googleapis.com/calendar/v3/calendars/primary/events";
const FETCH_TIMEOUT_MS = 10_000;
const SILENT_AUTH_TIMEOUT_MS = 10_000;
const EXPIRY_SLACK_MS = 60_000;
const DAY_MS = 24 * 60 * 60_000;

export class CalendarAuthError extends Error {}

interface GoogleToken {
  accessToken: string;
  expiresAt: number;
}

export async function fetchUpcoming(
  token: string,
  nowMs: number,
  fetchImpl: typeof fetch = fetch,
): Promise<CalendarEvent[]> {
  const params = new URLSearchParams({
    timeMin: new Date(nowMs).toISOString(),
    timeMax: new Date(nowMs + DAY_MS).toISOString(),
    singleEvents: "true",
    orderBy: "startTime",
    maxResults: "20",
  });
  return withTimeout(FETCH_TIMEOUT_MS, async (signal) => {
    const response = await fetchImpl(`${EVENTS_URL}?${params}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal,
    });
    if (response.status === 401)
      throw new CalendarAuthError("Calendar token rejected");
    if (!response.ok)
      throw new Error(`Calendar request failed: ${response.status}`);
    return parseEvents(await response.json());
  });
}

export type TokenResult =
  { kind: "token"; token: GoogleToken } | { kind: "failed" };

const FAILED: TokenResult = { kind: "failed" };

// launchWebAuthFlow rejects the same way whether the user must act, the network
// failed or the flow timed out, so a failure is never read as "needs the user".
export async function requestToken(interactive: boolean): Promise<TokenResult> {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", import.meta.env.WXT_GOOGLE_CLIENT_ID ?? "");
  url.searchParams.set("response_type", "token");
  url.searchParams.set("redirect_uri", browser.identity.getRedirectURL());
  url.searchParams.set("scope", CALENDAR_SCOPE);
  let returned: string | undefined;
  try {
    returned = await browser.identity.launchWebAuthFlow({
      url: url.toString(),
      interactive,
      ...(interactive
        ? {}
        : { timeoutMsForNonInteractive: SILENT_AUTH_TIMEOUT_MS }),
    });
  } catch {
    return FAILED;
  }
  if (!returned) return FAILED;
  const hash = returned.split("#")[1] ?? "";
  const fragment = new URLSearchParams(hash);
  const accessToken = fragment.get("access_token");
  const expiresIn = Number(fragment.get("expires_in"));
  if (!accessToken || !Number.isFinite(expiresIn) || expiresIn <= 0)
    return FAILED;
  return {
    kind: "token",
    token: { accessToken, expiresAt: Date.now() + expiresIn * 1000 },
  };
}

const TOKEN_KEY = "googleToken";

export const parseGoogleToken = parseObject<GoogleToken>(
  {
    accessToken: parseString,
    expiresAt: parseNumber,
  },
  {},
);

async function readToken(): Promise<GoogleToken | null> {
  const stored = await browser.storage.session.get(TOKEN_KEY);
  return parseGoogleToken(stored[TOKEN_KEY]) ?? null;
}

export async function storeToken(token: GoogleToken): Promise<void> {
  await browser.storage.session.set({ [TOKEN_KEY]: token });
}

export async function clearToken(): Promise<void> {
  await browser.storage.session.remove(TOKEN_KEY);
}

export async function getCalendarToken(
  interactive: boolean,
): Promise<string | null> {
  const cached = await readToken();
  if (cached && cached.expiresAt - EXPIRY_SLACK_MS > Date.now()) {
    return cached.accessToken;
  }
  const fresh = await requestToken(interactive);
  if (fresh.kind === "failed") return null;
  await storeToken(fresh.token);
  return fresh.token.accessToken;
}
