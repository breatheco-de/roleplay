/**
 * Read hosted-login callback `token` (and optional `attempt`) from the query string,
 * then strip them from the URL so they do not linger in history / Referer / analytics.
 */
export function consumeCallbackToken(
  searchParams?: URLSearchParams | string | null,
): string | null {
  const params =
    searchParams == null
      ? typeof window !== "undefined"
        ? new URLSearchParams(window.location.search)
        : new URLSearchParams()
      : typeof searchParams === "string"
        ? new URLSearchParams(searchParams)
        : new URLSearchParams(searchParams.toString());

  const token = params.get("token")?.trim() || null;
  if (!token) return null;

  params.delete("token");
  params.delete("attempt");

  if (typeof window !== "undefined" && typeof history !== "undefined") {
    const qs = params.toString();
    const next = `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`;
    history.replaceState(history.state, "", next);
  }

  return token;
}
