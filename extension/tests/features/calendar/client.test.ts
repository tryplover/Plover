import { describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";
import {
  CalendarAuthError,
  fetchUpcoming,
  getCalendarToken,
  parseGoogleToken,
} from "@/features/calendar/client";

const T0 = Date.parse("2026-10-26T15:00:00Z");

describe("fetchUpcoming", () => {
  it("requests the next 24h of the primary calendar with a bearer token", async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () =>
      Response.json({
        items: [
          {
            id: "a",
            summary: "Stand-up",
            start: { dateTime: "2026-10-26T16:00:00Z" },
            end: { dateTime: "2026-10-26T16:30:00Z" },
          },
        ],
      }),
    );
    const events = await fetchUpcoming("tok", T0, fetchImpl);
    const [url, init] = fetchImpl.mock.calls[0] ?? [];
    const parsedUrl = new URL(String(url));
    expect(parsedUrl.origin + parsedUrl.pathname).toBe(
      "https://www.googleapis.com/calendar/v3/calendars/primary/events",
    );
    expect(Object.fromEntries(parsedUrl.searchParams)).toEqual({
      timeMin: "2026-10-26T15:00:00.000Z",
      timeMax: "2026-10-27T15:00:00.000Z",
      singleEvents: "true",
      orderBy: "startTime",
      maxResults: "20",
    });
    expect((init?.headers as Record<string, string>)["Authorization"]).toBe(
      "Bearer tok",
    );
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    expect(events).toHaveLength(1);
  });

  it("throws CalendarAuthError on 401 and Error on other failures", async () => {
    const f401 = vi.fn<typeof fetch>(
      async () => new Response("no", { status: 401 }),
    );
    await expect(fetchUpcoming("t", T0, f401)).rejects.toBeInstanceOf(
      CalendarAuthError,
    );
    const f500 = vi.fn<typeof fetch>(
      async () => new Response("no", { status: 500 }),
    );
    await expect(fetchUpcoming("t", T0, f500)).rejects.toThrow(/500/);
  });
});

describe("parseGoogleToken", () => {
  it("accepts a stored token and rejects malformed ones", () => {
    expect(parseGoogleToken({ accessToken: "a", expiresAt: 5 })).toEqual({
      accessToken: "a",
      expiresAt: 5,
    });
    expect(parseGoogleToken({ accessToken: "a" })).toBeUndefined();
    expect(parseGoogleToken({ accessToken: 1, expiresAt: 5 })).toBeUndefined();
    expect(parseGoogleToken("token")).toBeUndefined();
    expect(parseGoogleToken(undefined)).toBeUndefined();
  });
});

describe("getCalendarToken with a malformed cached token", () => {
  it("ignores it and asks for a new one", async () => {
    await fakeBrowser.storage.session.set({ googleToken: { accessToken: 3 } });
    Object.assign(fakeBrowser.identity, {
      getRedirectURL: () => "https://x.chromiumapp.org/",
      launchWebAuthFlow: vi.fn(
        async () =>
          "https://x.chromiumapp.org/#access_token=fresh&expires_in=3600",
      ),
    });
    expect(await getCalendarToken(false)).toBe("fresh");
  });
});
