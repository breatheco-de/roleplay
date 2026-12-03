export type UtteranceCaptureOptions = {
  stream: MediaStream;
  /** Quiet time after speech before ending (ms). */
  silenceMs?: number;
  /** Minimum ms of speech energy before silence can end the turn. */
  minSpeechMs?: number;
  /** Level 0–1 treated as speech. */
  speechThreshold?: number;
  /** Called with instantaneous level while capturing (for soft duck). */
  onLevel?: (level: number) => void;
  getLevel?: () => number;
  signal?: AbortSignal;
};

const DEFAULT_SILENCE_MS = 1700;
const DEFAULT_MIN_SPEECH_MS = 450;
const DEFAULT_SPEECH_THRESHOLD = 0.06;

/**
 * Record until silence end-of-utterance (after min speech), or abort.
 * Returns null if aborted / muted cancel / no speech.
 */
export async function captureUtterance(
  options: UtteranceCaptureOptions,
): Promise<Blob | null> {
  const {
    stream,
    silenceMs = DEFAULT_SILENCE_MS,
    minSpeechMs = DEFAULT_MIN_SPEECH_MS,
    speechThreshold = DEFAULT_SPEECH_THRESHOLD,
    onLevel,
    getLevel,
    signal,
  } = options;

  if (typeof MediaRecorder === "undefined") {
    throw Object.assign(new Error("MediaRecorder unsupported"), {
      code: "VOICE_UNSUPPORTED",
    });
  }

  const mime = pickMimeType();
  const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  let speechStartedAt: number | null = null;
  let lastSpeechAt: number | null = null;
  let resolveDone: (blob: Blob | null) => void;
  const done = new Promise<Blob | null>((resolve) => {
    resolveDone = resolve;
  });

  const onAbort = () => {
    cleanup();
    try {
      if (recorder.state !== "inactive") recorder.stop();
    } catch {
      // ignore
    }
    resolveDone(null);
  };

  signal?.addEventListener("abort", onAbort, { once: true });

  let raf = 0;
  let audioContext: AudioContext | null = null;
  let analyser: AnalyserNode | null = null;

  const readLevel = (): number => {
    if (getLevel) return getLevel();
    if (!analyser) return 0;
    const data = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteFrequencyData(data);
    return data.reduce((a, b) => a + b, 0) / (data.length || 1) / 255;
  };

  if (!getLevel && typeof AudioContext !== "undefined") {
    audioContext = new AudioContext();
    const source = audioContext.createMediaStreamSource(stream);
    analyser = audioContext.createAnalyser();
    analyser.fftSize = 256;
    source.connect(analyser);
  }

  const tick = () => {
    if (signal?.aborted) return;
    const level = readLevel();
    onLevel?.(level);
    const now = performance.now();
    if (level >= speechThreshold) {
      if (speechStartedAt === null) speechStartedAt = now;
      lastSpeechAt = now;
    } else if (
      speechStartedAt !== null &&
      lastSpeechAt !== null &&
      now - speechStartedAt >= minSpeechMs &&
      now - lastSpeechAt >= silenceMs
    ) {
      cleanupMonitor();
      try {
        if (recorder.state === "recording") recorder.stop();
      } catch {
        resolveDone(null);
      }
      return;
    }
    raf = requestAnimationFrame(tick);
  };

  const cleanupMonitor = () => {
    cancelAnimationFrame(raf);
    void audioContext?.close();
    audioContext = null;
    analyser = null;
  };

  const cleanup = () => {
    cleanupMonitor();
    signal?.removeEventListener("abort", onAbort);
  };

  recorder.onstop = () => {
    cleanup();
    if (signal?.aborted || chunks.length === 0 || speechStartedAt === null) {
      resolveDone(null);
      return;
    }
    resolveDone(new Blob(chunks, { type: recorder.mimeType || mime || "audio/webm" }));
  };

  recorder.onerror = () => {
    cleanup();
    resolveDone(null);
  };

  recorder.start(250);
  raf = requestAnimationFrame(tick);
  return done;
}

function pickMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
  ];
  return candidates.find((c) => MediaRecorder.isTypeSupported(c));
}
