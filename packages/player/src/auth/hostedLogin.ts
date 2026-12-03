/**
 * BreatheCode universal hosted login URL.
 * API redirects to `<callback>?token=<login_token>&attempt=1` after success.
 */
export function buildHostedLoginUrl(apiBaseUrl: string, callbackUrl: string): string {
  const base = apiBaseUrl.replace(/\/$/, "");
  const url = new URL(`${base}/v1/auth/view/login`);
  url.searchParams.set("url", callbackUrl);
  return url.toString();
}

/** Callback URL for hosted login: current page without token/attempt query params. */
export function buildAuthCallbackUrl(
  origin: string,
  pathname: string,
  searchParams: URLSearchParams | string,
): string {
  const params =
    typeof searchParams === "string"
      ? new URLSearchParams(searchParams)
      : new URLSearchParams(searchParams.toString());
  params.delete("token");
  params.delete("attempt");
  const qs = params.toString();
  return `${origin}${pathname}${qs ? `?${qs}` : ""}`;
}
