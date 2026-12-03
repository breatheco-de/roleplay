import { clearSharedToken } from "./sharedTokenCookie.js";

export type BreathecodeUserProfile = {
  id: number;
  displayName: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  avatarUrl?: string;
};

function formatDisplayName(data: {
  first_name?: string;
  last_name?: string;
  username?: string;
  email?: string;
}): string {
  const first = (data.first_name ?? "").trim();
  const last = (data.last_name ?? "").trim();
  const full = [first, last].filter(Boolean).join(" ");
  return full || data.username?.trim() || data.email?.trim() || "You";
}

/**
 * Resolve the learner profile from a BreatheCode login token.
 * `GET /v1/auth/user/me` with `Authorization: Token <token>`.
 */
export async function fetchBreathecodeUserProfile(
  apiBaseUrl: string,
  token: string,
): Promise<BreathecodeUserProfile | null> {
  if (!apiBaseUrl || !token) return null;
  const base = apiBaseUrl.replace(/\/$/, "");
  try {
    const res = await fetch(`${base}/v1/auth/user/me`, {
      headers: {
        Authorization: `Token ${token}`,
        Accept: "application/json",
      },
    });
    // Soft-fail mid-session (3a): drop shared SSO cookie; caller keeps the live attempt.
    if (res.status === 401) {
      clearSharedToken();
      return null;
    }
    if (!res.ok) return null;
    const data = (await res.json()) as {
      id?: number;
      first_name?: string;
      last_name?: string;
      username?: string;
      email?: string;
      github?: { avatar_url?: string } | null;
      profile?: { avatar_url?: string } | null;
    };
    if (typeof data.id !== "number") return null;
    const avatarUrl =
      data.profile?.avatar_url?.trim() || data.github?.avatar_url?.trim() || undefined;
    return {
      id: data.id,
      displayName: formatDisplayName(data),
      firstName: data.first_name?.trim() || undefined,
      lastName: data.last_name?.trim() || undefined,
      email: data.email,
      avatarUrl,
    };
  } catch {
    return null;
  }
}
