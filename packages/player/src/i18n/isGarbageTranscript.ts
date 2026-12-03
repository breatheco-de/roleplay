/**
 * Detect empty or clearly unusable STT output before accepting a voice turn.
 */
export function isGarbageTranscript(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;
  // Too short to be a real spoken turn
  if (trimmed.length < 2) return true;
  // Mostly non-letter noise
  const letters = trimmed.replace(/[^\p{L}\p{N}]+/gu, "");
  if (letters.length < 2) return true;
  // Repeated single token noise (e.g. "um um um", "a a a")
  const tokens = trimmed.toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length >= 3 && new Set(tokens).size === 1 && tokens[0]!.length <= 3) {
    return true;
  }
  return false;
}
