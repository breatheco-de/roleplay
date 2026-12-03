export type BreathecodeTokenInfo = {
  token: string;
  tokenType: string;
  expiresAt: string;
  userId: number;
};

/**
 * Validate a BreatheCode token and read expiry / type.
 * `GET /v1/auth/token/<token>` (no Authorization header).
 */
export async function validateBreathecodeToken(
  apiBaseUrl: string,
  token: string,
): Promise<BreathecodeTokenInfo | null> {
  if (!apiBaseUrl || !token) return null;
  const base = apiBaseUrl.replace(/\/$/, "");
  try {
    const res = await fetch(`${base}/v1/auth/token/${encodeURIComponent(token)}`, {
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      token?: string;
      token_type?: string;
      expires_at?: string;
      user_id?: number;
    };
    if (!data.token || !data.token_type || !data.expires_at || typeof data.user_id !== "number") {
      return null;
    }
    if (Date.parse(data.expires_at) <= Date.now()) return null;
    return {
      token: data.token,
      tokenType: data.token_type,
      expiresAt: data.expires_at,
      userId: data.user_id,
    };
  } catch {
    return null;
  }
}
