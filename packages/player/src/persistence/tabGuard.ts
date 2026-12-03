const LOCK_PREFIX = "roleplay:lock:";
const OWNER_PREFIX = "roleplay:tabOwner:";

export type TabGuardResult =
  | { status: "acquired" }
  | { status: "blocked"; ownerId: string };

function createOwnerId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `tab-${Date.now()}`;
}

/** Stable per-tab id that survives reload (sessionStorage) so Take over does not loop. */
export function getOrCreateTabOwnerId(packageId: string): string {
  if (typeof sessionStorage === "undefined") return createOwnerId();
  const key = OWNER_PREFIX + packageId;
  try {
    const existing = sessionStorage.getItem(key);
    if (existing) return existing;
    const id = createOwnerId();
    sessionStorage.setItem(key, id);
    return id;
  } catch {
    return createOwnerId();
  }
}

export function tryAcquireTabLock(packageId: string, ownerId: string): TabGuardResult {
  if (typeof localStorage === "undefined") return { status: "acquired" };
  const key = LOCK_PREFIX + packageId;
  try {
    const existing = localStorage.getItem(key);
    if (existing && existing !== ownerId) {
      return { status: "blocked", ownerId: existing };
    }
    localStorage.setItem(key, ownerId);
    return { status: "acquired" };
  } catch {
    return { status: "acquired" };
  }
}

export function releaseTabLock(packageId: string, ownerId: string): void {
  if (typeof localStorage === "undefined") return;
  const key = LOCK_PREFIX + packageId;
  try {
    if (localStorage.getItem(key) === ownerId) localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export function forceTakeOverTabLock(packageId: string, ownerId: string): void {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(LOCK_PREFIX + packageId, ownerId);
}
