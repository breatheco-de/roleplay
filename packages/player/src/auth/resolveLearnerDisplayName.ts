import { fetchBreathecodeUserProfile } from "./fetchUserProfile.js";

const DEFAULT_PROFILE_WAIT_MS = 800;

export type ResolveLearnerDisplayNameInput = {
  displayNameProp?: string;
  token?: string;
  breathecodeApiUrl?: string;
  /** Used when prop and profile are missing. */
  fallback?: string;
  waitMs?: number;
};

/**
 * Prefer host `displayName`, else wait briefly for BreatheCode profile, else fallback.
 */
export async function resolveLearnerDisplayName(
  input: ResolveLearnerDisplayNameInput,
): Promise<string> {
  const fromProp = input.displayNameProp?.trim();
  if (fromProp) return fromProp;

  const fallback = input.fallback?.trim() || "You";
  const token = input.token?.trim();
  const bcUrl = input.breathecodeApiUrl?.trim();
  if (!token || !bcUrl) return fallback;

  const waitMs = input.waitMs ?? DEFAULT_PROFILE_WAIT_MS;
  const profilePromise = fetchBreathecodeUserProfile(bcUrl, token).then(
    (p) => p?.displayName?.trim() || undefined,
  );
  const timedOut = new Promise<undefined>((resolve) => {
    setTimeout(() => resolve(undefined), waitMs);
  });
  const fromProfile = await Promise.race([profilePromise, timedOut]);
  return fromProfile || fallback;
}
