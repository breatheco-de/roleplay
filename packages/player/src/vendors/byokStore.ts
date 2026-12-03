export type ByokVendors = {
  openrouter?: { apiKey?: string; model?: string };
  deepgram?: { apiKey?: string };
  elevenlabs?: { apiKey?: string; voiceId?: string };
};

export type VendorStatusResponse = {
  openrouter: { configured: boolean; model?: string };
  deepgram: { configured: boolean };
  elevenlabs: { configured: boolean };
};

export type TurnBrainMode = "llm-server" | "llm-byok" | "stub";
export type SpeechVendorMode = "server" | "byok" | "missing";

const STORAGE_KEY = "roleplay:byok:vendors";

function canUseStorage(): boolean {
  return typeof sessionStorage !== "undefined";
}

export function loadByokVendors(): ByokVendors {
  if (!canUseStorage()) return {};
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as ByokVendors;
    return sanitizeVendors(parsed);
  } catch {
    return {};
  }
}

export function saveByokVendors(vendors: ByokVendors): void {
  if (!canUseStorage()) return;
  const clean = sanitizeVendors(vendors);
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
}

export function clearByokVendors(): void {
  if (!canUseStorage()) return;
  sessionStorage.removeItem(STORAGE_KEY);
}

function sanitizeVendors(input: ByokVendors): ByokVendors {
  const out: ByokVendors = {};
  const orKey = input.openrouter?.apiKey?.trim();
  const orModel = input.openrouter?.model?.trim();
  if (orKey || orModel) {
    out.openrouter = {
      ...(orKey ? { apiKey: orKey } : {}),
      ...(orModel ? { model: orModel } : {}),
    };
  }
  const dgKey = input.deepgram?.apiKey?.trim();
  if (dgKey) out.deepgram = { apiKey: dgKey };
  const elKey = input.elevenlabs?.apiKey?.trim();
  const elVoice = input.elevenlabs?.voiceId?.trim();
  if (elKey || elVoice) {
    out.elevenlabs = {
      ...(elKey ? { apiKey: elKey } : {}),
      ...(elVoice ? { voiceId: elVoice } : {}),
    };
  }
  return out;
}

/** Strip empty branches before sending on the wire. */
export function vendorsForRequest(vendors: ByokVendors = loadByokVendors()): ByokVendors | undefined {
  const clean = sanitizeVendors(vendors);
  if (!clean.openrouter && !clean.deepgram && !clean.elevenlabs) return undefined;
  return clean;
}

export async function fetchVendorStatus(apiBaseUrl: string): Promise<VendorStatusResponse> {
  const base = apiBaseUrl.replace(/\/$/, "");
  const res = await fetch(`${base}/api/vendors/status`);
  if (!res.ok) {
    return {
      openrouter: { configured: false },
      deepgram: { configured: false },
      elevenlabs: { configured: false },
    };
  }
  return (await res.json()) as VendorStatusResponse;
}

export function resolveTurnBrainMode(
  status: VendorStatusResponse | null,
  byok: ByokVendors,
): TurnBrainMode {
  if (status?.openrouter.configured) return "llm-server";
  if (byok.openrouter?.apiKey?.trim()) return "llm-byok";
  return "stub";
}

export function resolveSpeechVendorMode(
  vendor: "deepgram" | "elevenlabs",
  status: VendorStatusResponse | null,
  byok: ByokVendors,
): SpeechVendorMode {
  if (vendor === "deepgram") {
    if (status?.deepgram.configured) return "server";
    if (byok.deepgram?.apiKey?.trim()) return "byok";
    return "missing";
  }
  if (status?.elevenlabs.configured) return "server";
  if (byok.elevenlabs?.apiKey?.trim()) return "byok";
  return "missing";
}

/** Client-side speech ready: env or BYOK covers configured STT/TTS providers. */
export function speechReadyWithByok(
  stt: "deepgram" | "elevenlabs",
  tts: "deepgram" | "elevenlabs",
  status: VendorStatusResponse | null,
  byok: ByokVendors,
): boolean {
  const sttOk = resolveSpeechVendorMode(stt, status, byok) !== "missing";
  const ttsOk = resolveSpeechVendorMode(tts, status, byok) !== "missing";
  return sttOk && ttsOk;
}
