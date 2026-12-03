import { describe, expect, it, vi } from "vitest";
import { consumeCallbackToken } from "./consumeCallbackToken.js";
import { buildAuthCallbackUrl, buildHostedLoginUrl } from "./hostedLogin.js";
import { resolveAuthSession } from "./resolveAuthSession.js";
import {
  isFourGeeksHostname,
  isLocalHostname,
  sharedTokenCookieAttrs,
} from "./sharedTokenCookie.js";
import type { BreathecodeTokenInfo } from "./validateToken.js";
import type { BreathecodeUserProfile } from "./fetchUserProfile.js";

describe("sharedTokenCookieAttrs", () => {
  it("adds domain=.4geeks.com on production 4geeks hosts", () => {
    const attrs = sharedTokenCookieAttrs(3600, {
      hostname: "roleplay.4geeks.com",
      protocol: "https:",
    });
    expect(attrs).toContain("domain=.4geeks.com");
    expect(attrs).toContain("secure");
    expect(attrs).toContain("samesite=lax");
    expect(attrs).toContain("max-age=3600");
  });

  it("omits domain on localhost", () => {
    const attrs = sharedTokenCookieAttrs(120, {
      hostname: "localhost",
      protocol: "http:",
    });
    expect(attrs).not.toContain("domain=");
    expect(attrs).not.toContain("secure");
  });
});

describe("hostname helpers", () => {
  it("detects local and 4geeks hosts", () => {
    expect(isLocalHostname("localhost")).toBe(true);
    expect(isLocalHostname("127.0.0.1")).toBe(true);
    expect(isFourGeeksHostname("roleplay.4geeks.com")).toBe(true);
    expect(isFourGeeksHostname("4geeks.com")).toBe(true);
    expect(isFourGeeksHostname("example.com")).toBe(false);
  });
});

describe("hostedLogin helpers", () => {
  it("builds hosted login URL with encoded callback", () => {
    const url = buildHostedLoginUrl(
      "https://breathecode.herokuapp.com",
      "https://roleplay.4geeks.com/?package=spin",
    );
    expect(url).toContain("/v1/auth/view/login?");
    expect(url).toContain("url=");
    expect(decodeURIComponent(new URL(url).searchParams.get("url")!)).toBe(
      "https://roleplay.4geeks.com/?package=spin",
    );
  });

  it("strips token and attempt from callback URL", () => {
    const callback = buildAuthCallbackUrl(
      "https://roleplay.4geeks.com",
      "/",
      "package=spin&token=abc&attempt=1&mode=practice",
    );
    expect(callback).toBe("https://roleplay.4geeks.com/?package=spin&mode=practice");
  });
});

describe("consumeCallbackToken", () => {
  it("reads token and strips query params via replaceState", () => {
    const replaceState = vi.fn();
    const original = globalThis.window;
    // @ts-expect-error test stub
    globalThis.window = {
      location: {
        search: "?token=tok123&attempt=1&package=spin",
        pathname: "/",
        hash: "",
      },
    };
    // @ts-expect-error test stub
    globalThis.history = { replaceState, state: {} };

    const token = consumeCallbackToken();
    expect(token).toBe("tok123");
    expect(replaceState).toHaveBeenCalled();
    const nextUrl = replaceState.mock.calls[0]?.[2] as string;
    expect(nextUrl).toBe("/?package=spin");

    globalThis.window = original;
  });
});

describe("resolveAuthSession", () => {
  const profile: BreathecodeUserProfile = {
    id: 42,
    displayName: "Jane Doe",
  };

  const loginInfo: BreathecodeTokenInfo = {
    token: "login-tok",
    tokenType: "login",
    expiresAt: "2099-01-01T00:00:00Z",
    userId: 42,
  };

  const attemptInfo: BreathecodeTokenInfo = {
    token: "attempt-tok",
    tokenType: "temporal",
    expiresAt: "2099-01-01T00:00:00Z",
    userId: 42,
  };

  it("prefers explicit token over cookie and writes cookie for login type", async () => {
    const writeCookie = vi.fn();
    const clearCookie = vi.fn();
    const result = await resolveAuthSession({
      apiBaseUrl: "https://bc.example",
      explicitToken: "login-tok",
      readCookie: () => "cookie-tok",
      writeCookie,
      clearCookie,
      validateToken: async (_base, token) =>
        token === "login-tok" ? loginInfo : null,
      fetchProfile: async () => profile,
    });
    expect(result.status).toBe("ok");
    if (result.status === "ok") {
      expect(result.session.userId).toBe("42");
      expect(result.session.token).toBe("login-tok");
    }
    expect(writeCookie).toHaveBeenCalledWith("login-tok", loginInfo.expiresAt);
  });

  it("does not write shared cookie for non-login tokens", async () => {
    const writeCookie = vi.fn();
    const result = await resolveAuthSession({
      apiBaseUrl: "https://bc.example",
      explicitToken: "attempt-tok",
      readCookie: () => null,
      writeCookie,
      clearCookie: vi.fn(),
      validateToken: async () => attemptInfo,
      fetchProfile: async () => profile,
    });
    expect(result.status).toBe("ok");
    expect(writeCookie).not.toHaveBeenCalled();
  });

  it("clears cookie and returns none when validation fails", async () => {
    const clearCookie = vi.fn();
    const result = await resolveAuthSession({
      apiBaseUrl: "https://bc.example",
      explicitToken: "bad",
      readCookie: () => null,
      writeCookie: vi.fn(),
      clearCookie,
      validateToken: async () => null,
      fetchProfile: async () => profile,
    });
    expect(result).toEqual({ status: "none" });
    expect(clearCookie).toHaveBeenCalled();
  });

  it("returns profileMissing without clearing login cookie write", async () => {
    const writeCookie = vi.fn();
    const clearCookie = vi.fn();
    const result = await resolveAuthSession({
      apiBaseUrl: "https://bc.example",
      explicitToken: "login-tok",
      readCookie: () => null,
      writeCookie,
      clearCookie,
      validateToken: async () => loginInfo,
      fetchProfile: async () => null,
    });
    expect(result.status).toBe("profileMissing");
    expect(writeCookie).toHaveBeenCalled();
    expect(clearCookie).not.toHaveBeenCalled();
  });

  it("falls back to cookie when no explicit token", async () => {
    const result = await resolveAuthSession({
      apiBaseUrl: "https://bc.example",
      readCookie: () => "login-tok",
      writeCookie: vi.fn(),
      clearCookie: vi.fn(),
      validateToken: async () => loginInfo,
      fetchProfile: async () => profile,
    });
    expect(result.status).toBe("ok");
  });
});
