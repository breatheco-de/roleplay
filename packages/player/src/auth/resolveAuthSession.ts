import { fetchBreathecodeUserProfile } from "./fetchUserProfile.js";
import {
  clearSharedToken,
  readSharedToken,
  writeSharedToken,
} from "./sharedTokenCookie.js";
import { validateBreathecodeToken } from "./validateToken.js";

export type ResolvedAuthSession = {
  token: string;
  userId: string;
  displayName: string;
  avatarUrl?: string;
  tokenType: string;
};

export type ResolveAuthSessionResult =
  | { status: "ok"; session: ResolvedAuthSession }
  | { status: "profileMissing"; token: string; tokenType: string; userIdHint?: string }
  | { status: "none" };

export type ResolveAuthSessionOptions = {
  apiBaseUrl: string;
  /** Host prop or already-consumed query token (wins over cookie). */
  explicitToken?: string | null;
  /**
   * When true, skip cookie write even for login tokens (rarely needed).
   * Default: write `4g_tok` only when `token_type === "login"`.
   */
  skipCookieWrite?: boolean;
  /** Injected for tests. */
  fetchProfile?: typeof fetchBreathecodeUserProfile;
  validateToken?: typeof validateBreathecodeToken;
  readCookie?: typeof readSharedToken;
  writeCookie?: typeof writeSharedToken;
  clearCookie?: typeof clearSharedToken;
};

/**
 * Resolve BreatheCode auth for a page load.
 * Precedence: explicit token → `4g_tok` cookie.
 * Only `login` tokens refresh the shared cookie.
 * Profile is required for `ok`; otherwise `profileMissing` for Retry UI.
 */
export async function resolveAuthSession(
  options: ResolveAuthSessionOptions,
): Promise<ResolveAuthSessionResult> {
  const validate = options.validateToken ?? validateBreathecodeToken;
  const fetchProfile = options.fetchProfile ?? fetchBreathecodeUserProfile;
  const readCookie = options.readCookie ?? readSharedToken;
  const writeCookie = options.writeCookie ?? writeSharedToken;
  const clearCookie = options.clearCookie ?? clearSharedToken;

  const explicit = options.explicitToken?.trim() || null;
  const fromCookie = readCookie()?.trim() || null;
  const candidate = explicit || fromCookie;
  if (!candidate) return { status: "none" };

  const info = await validate(options.apiBaseUrl, candidate);
  if (!info) {
    clearCookie();
    return { status: "none" };
  }

  if (!options.skipCookieWrite && info.tokenType === "login") {
    writeCookie(info.token, info.expiresAt);
  }

  const profile = await fetchProfile(options.apiBaseUrl, info.token);
  if (!profile) {
    return {
      status: "profileMissing",
      token: info.token,
      tokenType: info.tokenType,
      userIdHint: String(info.userId),
    };
  }

  return {
    status: "ok",
    session: {
      token: info.token,
      userId: String(profile.id),
      displayName: profile.displayName,
      avatarUrl: profile.avatarUrl,
      tokenType: info.tokenType,
    },
  };
}

/**
 * Retry profile fetch after a `profileMissing` result (keeps login cookie intact).
 */
export async function retryAuthProfile(
  apiBaseUrl: string,
  token: string,
  tokenType: string,
  fetchProfile: typeof fetchBreathecodeUserProfile = fetchBreathecodeUserProfile,
): Promise<ResolveAuthSessionResult> {
  const profile = await fetchProfile(apiBaseUrl, token);
  if (!profile) {
    return { status: "profileMissing", token, tokenType };
  }
  return {
    status: "ok",
    session: {
      token,
      userId: String(profile.id),
      displayName: profile.displayName,
      avatarUrl: profile.avatarUrl,
      tokenType,
    },
  };
}
