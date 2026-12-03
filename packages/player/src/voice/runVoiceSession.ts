import type { SessionController, SpeechToTextPort, TextToSpeechPort } from "@breatheco-de/roleplay-core";
import { isGarbageTranscript } from "../i18n/isGarbageTranscript.js";
import type { BrowserVoiceAdapter } from "./browser/BrowserVoiceAdapter.js";
import { captureUtterance } from "./utteranceCapture.js";

export type VoiceSessionUi = {
  setOrbState: (s: "listening" | "thinking" | "speaking" | "muted" | "idle") => void;
  setAgentLine: (text: string | ((prev: string) => string)) => void;
  setUserLine: (text: string) => void;
  setAudioHint: (text: string | null) => void;
};

export type VoiceSessionOptions = {
  controller: SessionController;
  voice: BrowserVoiceAdapter;
  stt: SpeechToTextPort;
  tts: TextToSpeechPort;
  ui: VoiceSessionUi;
  isMuted: () => boolean;
  signal: AbortSignal;
  /** Localized “didn’t catch that” line. */
  didntCatchMessage?: string;
  ttsOpenFailMessage?: string;
  ttsReplyFailMessage?: string;
};

const BARGE_THRESHOLD = 0.1;
const BARGE_HOLD_MS = 220;

/**
 * Opening TTS (soft-fail) then listen → STT → turn → TTS loop until aborted.
 */
export async function runVoiceSession(options: VoiceSessionOptions): Promise<void> {
  const { controller, voice, stt, tts, ui, isMuted, signal } = options;
  const didntCatch = options.didntCatchMessage ?? "Didn’t catch that — try again";
  const ttsOpenFail =
    options.ttsOpenFailMessage ?? "Couldn’t play audio — you can still speak.";
  const ttsReplyFail =
    options.ttsReplyFailMessage ?? "Couldn’t play the reply — read the caption.";

  const opening =
    controller.getTranscript().find((m) => m.role === "npc")?.text ??
    controller.pkg.opening?.text ??
    "";
  if (opening) ui.setAgentLine(opening);

  if (opening && !signal.aborted) {
    try {
      ui.setOrbState("speaking");
      await playTts(tts, voice, opening, { signal, isMuted, onBargeIn: null });
    } catch {
      ui.setAudioHint(ttsOpenFail);
      window.setTimeout(() => ui.setAudioHint(null), 4000);
    }
  }

  if (!signal.aborted) {
    ui.setOrbState(isMuted() ? "muted" : "listening");
  }

  while (!signal.aborted) {
    if (isMuted()) {
      ui.setOrbState("muted");
      await waitUntil(() => !isMuted() || signal.aborted, signal);
      if (signal.aborted) break;
      ui.setOrbState("listening");
    }

    const stream = voice.getLocalStream();
    if (!stream) {
      await sleep(200);
      continue;
    }

    const captureAbort = new AbortController();
    const onParentAbort = () => captureAbort.abort();
    signal.addEventListener("abort", onParentAbort, { once: true });

    // Also abort capture when muted mid-utterance (6a)
    const mutePoll = window.setInterval(() => {
      if (isMuted()) captureAbort.abort();
    }, 100);

    let blob: Blob | null = null;
    try {
      blob = await captureUtterance({
        stream,
        silenceMs: 1700,
        minSpeechMs: 450,
        getLevel: () => voice.getInstantLevel(),
        signal: captureAbort.signal,
      });
    } finally {
      window.clearInterval(mutePoll);
      signal.removeEventListener("abort", onParentAbort);
    }

    if (signal.aborted || isMuted()) continue;
    if (!blob) {
      // Cancelled or no speech — keep listening
      continue;
    }

    ui.setOrbState("thinking");
    let text = (await stt.transcribe(blob)).text.trim();
    if (isGarbageTranscript(text)) {
      text = (await stt.transcribe(blob)).text.trim();
    }

    if (isGarbageTranscript(text)) {
      ui.setUserLine(didntCatch);
      window.setTimeout(() => ui.setUserLine(""), 3500);
      ui.setOrbState(isMuted() ? "muted" : "listening");
      continue;
    }

    ui.setUserLine(text);
    window.setTimeout(() => ui.setUserLine(""), 4000);

    ui.setAgentLine("");
    ui.setOrbState("thinking");
    await controller.submitLearnerText(text);
    if (signal.aborted) break;

    const reply =
      [...controller.getTranscript()].reverse().find((m) => m.role === "npc")?.text ?? "";
    if (reply) ui.setAgentLine(reply);

    if (reply && !signal.aborted) {
      ui.setOrbState("speaking");
      const barge = { triggered: false };
      try {
        await playTts(tts, voice, reply, {
          signal,
          isMuted,
          onBargeIn: () => {
            barge.triggered = true;
          },
        });
      } catch {
        ui.setAudioHint(ttsReplyFail);
        window.setTimeout(() => ui.setAudioHint(null), 4000);
      }
      if (barge.triggered && !signal.aborted && !isMuted()) {
        // Soft duck (2b): immediately continue loop to capture the interruption
        ui.setOrbState("listening");
        continue;
      }
    }

    if (!signal.aborted) {
      ui.setOrbState(isMuted() ? "muted" : "listening");
    }
  }
}

/**
 * Prefer a short first chunk so TTS can start before the full reply is ready.
 * Long Spanish openings were waiting on a single full-utterance synthesis.
 */
export function splitTtsChunks(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  const sentences = trimmed
    .split(/(?<=[.!?…])\s+/u)
    .map((s) => s.trim())
    .filter(Boolean);

  if (sentences.length <= 1) {
    return splitLongChunk(trimmed, 160);
  }

  const packed: string[] = [sentences[0]!];
  let buf = "";
  for (const sentence of sentences.slice(1)) {
    if (!buf) {
      buf = sentence;
    } else if (`${buf} ${sentence}`.length <= 220) {
      buf = `${buf} ${sentence}`;
    } else {
      packed.push(buf);
      buf = sentence;
    }
  }
  if (buf) packed.push(buf);
  return packed.flatMap((chunk) => splitLongChunk(chunk, 280));
}

function splitLongChunk(text: string, maxChars: number): string[] {
  if (text.length <= maxChars) return [text];
  const parts = text
    .split(/(?<=[,;:])\s+/u)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length <= 1) {
    const out: string[] = [];
    for (let i = 0; i < text.length; i += maxChars) {
      out.push(text.slice(i, i + maxChars).trim());
    }
    return out.filter(Boolean);
  }
  const out: string[] = [];
  let buf = "";
  for (const part of parts) {
    if (!buf) {
      buf = part;
    } else if (`${buf} ${part}`.length <= maxChars) {
      buf = `${buf} ${part}`;
    } else {
      out.push(buf);
      buf = part;
    }
  }
  if (buf) out.push(buf);
  return out;
}

async function playTts(
  tts: TextToSpeechPort,
  voice: BrowserVoiceAdapter,
  text: string,
  opts: {
    signal: AbortSignal;
    isMuted: () => boolean;
    onBargeIn: (() => void) | null;
  },
): Promise<void> {
  const chunks = splitTtsChunks(text);
  if (chunks.length === 0) return;

  let nextBytes = tts.synthesize(chunks[0]!);

  for (let i = 0; i < chunks.length; i++) {
    if (opts.signal.aborted) return;

    if (i + 1 < chunks.length) {
      // Prefetch the following chunk while this one plays.
      const prefetch = tts.synthesize(chunks[i + 1]!);
      const bytes = await nextBytes;
      if (opts.signal.aborted) return;
      const barged = await playAudioBytes(voice, bytes, opts);
      if (barged) return;
      nextBytes = prefetch;
      continue;
    }

    const bytes = await nextBytes;
    if (opts.signal.aborted) return;
    await playAudioBytes(voice, bytes, opts);
  }
}

/** @returns true when playback stopped due to barge-in */
async function playAudioBytes(
  voice: BrowserVoiceAdapter,
  bytes: ArrayBuffer | Blob,
  opts: {
    signal: AbortSignal;
    isMuted: () => boolean;
    onBargeIn: (() => void) | null;
  },
): Promise<boolean> {
  const el = voice.getPlaybackElement();
  const buffer = bytes instanceof Blob ? await bytes.arrayBuffer() : bytes;
  const url = URL.createObjectURL(new Blob([buffer], { type: "audio/mpeg" }));
  el.src = url;

  return new Promise<boolean>((resolve, reject) => {
    let settled = false;
    let bargeStarted: number | null = null;
    let raf = 0;

    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      cancelAnimationFrame(raf);
      el.onended = null;
      el.onerror = null;
      opts.signal.removeEventListener("abort", onAbort);
      URL.revokeObjectURL(url);
      fn();
    };

    const onAbort = () => {
      el.pause();
      finish(() => resolve(false));
    };

    opts.signal.addEventListener("abort", onAbort, { once: true });

    el.onended = () => finish(() => resolve(false));
    el.onerror = () => finish(() => reject(new Error("TTS playback failed")));

    const watchBarge = () => {
      if (settled || !opts.onBargeIn) return;
      if (opts.isMuted()) {
        bargeStarted = null;
      } else {
        const level = voice.getInstantLevel();
        if (level >= BARGE_THRESHOLD) {
          if (bargeStarted === null) bargeStarted = performance.now();
          else if (performance.now() - bargeStarted >= BARGE_HOLD_MS) {
            el.pause();
            opts.onBargeIn();
            finish(() => resolve(true));
            return;
          }
        } else {
          bargeStarted = null;
        }
      }
      raf = requestAnimationFrame(watchBarge);
    };

    void el
      .play()
      .then(() => {
        if (opts.onBargeIn) raf = requestAnimationFrame(watchBarge);
      })
      .catch((err) => finish(() => reject(err)));
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function waitUntil(pred: () => boolean, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const tick = () => {
      if (pred() || signal.aborted) {
        resolve();
        return;
      }
      setTimeout(tick, 120);
    };
    tick();
  });
}
