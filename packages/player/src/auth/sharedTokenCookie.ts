/** Shared BreatheCode login cookie across `*.4geeks.com` frontends. */
export const SHARED_TOKEN_COOKIE = "4g_tok";

export function isLocalHostname(hostname: string): boolean {
  return (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname) ||
    hostname.includes(":")
  );
}

export function isFourGeeksHostname(hostname: string): boolean {
  return hostname === "4geeks.com" || hostname.endsWith(".4geeks.com");
}

/** Cookie attribute string for writes / clears (exported for tests). */
export function sharedTokenCookieAttrs(
  maxAge: number,
  options: { hostname: string; protocol: string },
): string {
  const parts = [`path=/`, `max-age=${maxAge}`, `samesite=lax`];
  if (options.protocol === "https:") parts.push("secure");
  if (!isLocalHostname(options.hostname) && isFourGeeksHostname(options.hostname)) {
    parts.push("domain=.4geeks.com");
  }
  return parts.join("; ");
}

function cookieEnv(): { hostname: string; protocol: string } {
  if (typeof window === "undefined") {
    return { hostname: "localhost", protocol: "http:" };
  }
  return { hostname: window.location.hostname, protocol: window.location.protocol };
}

export function readSharedToken(): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${SHARED_TOKEN_COOKIE}=`));
  if (!match) return null;
  const raw = match.slice(SHARED_TOKEN_COOKIE.length + 1);
  try {
    return decodeURIComponent(raw) || null;
  } catch {
    return raw || null;
  }
}

export function clearSharedToken(): void {
  if (typeof document === "undefined") return;
  const { hostname, protocol } = cookieEnv();
  const base = [`path=/`, `max-age=0`, `samesite=lax`];
  if (protocol === "https:") base.push("secure");
  // Always clear host-only variant.
  document.cookie = `${SHARED_TOKEN_COOKIE}=; ${base.join("; ")}`;
  if (!isLocalHostname(hostname) && isFourGeeksHostname(hostname)) {
    document.cookie = `${SHARED_TOKEN_COOKIE}=; ${[...base, "domain=.4geeks.com"].join("; ")}`;
  }
}

export function writeSharedToken(token: string, expiresAt: string): void {
  if (typeof document === "undefined") return;
  clearSharedToken();
  const maxAge = Math.max(0, Math.floor((Date.parse(expiresAt) - Date.now()) / 1000));
  const { hostname, protocol } = cookieEnv();
  document.cookie = `${SHARED_TOKEN_COOKIE}=${encodeURIComponent(token)}; ${sharedTokenCookieAttrs(maxAge, { hostname, protocol })}`;
}
