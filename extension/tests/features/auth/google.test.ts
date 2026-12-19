import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  googleSignInUrl,
  makeNonce,
  parseIdTokenRedirect,
} from "@/features/auth/google";

const REDIRECT = "https://abc.chromiumapp.org/";

describe("googleSignInUrl", () => {
  it("builds an id_token implicit request for Plover's own client", () => {
    const url = new URL(googleSignInUrl("cid.apps", REDIRECT, "hashed123"));
    expect(url.origin + url.pathname).toBe(
      "https://accounts.google.com/o/oauth2/v2/auth",
    );
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: "cid.apps",
      response_type: "id_token",
      redirect_uri: REDIRECT,
      scope: "openid email profile",
      nonce: "hashed123",
      prompt: "select_account",
    });
  });
});

describe("makeNonce", () => {
  it("returns a 64-hex raw nonce whose hash is its SHA-256 hex", async () => {
    const { raw, hashed } = await makeNonce();
    expect(raw).toMatch(/^[0-9a-f]{64}$/);
    expect(hashed).toBe(createHash("sha256").update(raw).digest("hex"));
  });

  it("is different on every call", async () => {
    const first = await makeNonce();
    const second = await makeNonce();
    expect(first.raw).not.toBe(second.raw);
  });
});

describe("parseIdTokenRedirect", () => {
  it("reports cancelled when the flow returned nothing", () => {
    expect(parseIdTokenRedirect(undefined)).toEqual({ cancelled: true });
  });

  it("returns the id_token from the URL fragment", () => {
    expect(parseIdTokenRedirect(`${REDIRECT}#id_token=X`)).toEqual({
      idToken: "X",
    });
  });

  it("reads the id_token from the query when the fragment lacks it", () => {
    expect(parseIdTokenRedirect(`${REDIRECT}?id_token=Q`)).toEqual({
      idToken: "Q",
    });
  });

  it("treats access_denied as cancelled", () => {
    expect(parseIdTokenRedirect(`${REDIRECT}#error=access_denied`)).toEqual({
      cancelled: true,
    });
  });

  it("returns error_description when Google sends one", () => {
    expect(
      parseIdTokenRedirect(
        `${REDIRECT}#error=server_error&error_description=Boom`,
      ),
    ).toEqual({ error: "Boom" });
  });

  it("falls back to error when there is no error_description", () => {
    expect(parseIdTokenRedirect(`${REDIRECT}#error=invalid_request`)).toEqual({
      error: "invalid_request",
    });
  });

  it("reports cancelled when the URL has no token and no error", () => {
    expect(parseIdTokenRedirect(REDIRECT)).toEqual({ cancelled: true });
  });
});
