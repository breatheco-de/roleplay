import {
  persistenceKey,
  type PersistedSession,
  shouldRestoreSession,
} from "@breatheco-de/roleplay-core";

export function loadSession(
  prefix: string,
  packageId: string,
  mode: "practice" | "assessment",
  currentUserId?: string | null,
): PersistedSession | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(persistenceKey(prefix, packageId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedSession;
    return shouldRestoreSession(parsed, mode, currentUserId) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveSession(prefix: string, snapshot: PersistedSession): void {
  if (typeof localStorage === "undefined") return;
  if (snapshot.mode === "assessment") return;
  try {
    localStorage.setItem(persistenceKey(prefix, snapshot.packageId), JSON.stringify(snapshot));
  } catch {
    // ignore quota / private mode
  }
}

export function clearSession(prefix: string, packageId: string): void {
  if (typeof localStorage === "undefined") return;
  localStorage.removeItem(persistenceKey(prefix, packageId));
}
