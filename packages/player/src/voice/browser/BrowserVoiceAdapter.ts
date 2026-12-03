import type {
  MediaDeviceInfoLike,
  VoiceConnectContext,
  VoicePort,
} from "@breatheco-de/roleplay-core";

/**
 * Local mic/speakers only — no WebRTC room.
 */
export class BrowserVoiceAdapter implements VoicePort {
  private stream: MediaStream | null = null;
  private muted = false;
  private levelHandlers = new Set<(level: number) => void>();
  private remoteLevelHandlers = new Set<(level: number) => void>();
  private remoteHandlers = new Set<(stream: MediaStream) => void>();
  private micAnalyser: AnalyserNode | null = null;
  private remoteAnalyser: AnalyserNode | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private playbackSource: MediaElementAudioSourceNode | null = null;
  private audioContext: AudioContext | null = null;
  private raf = 0;
  private outputDeviceId: string | undefined;
  private playbackEl: HTMLAudioElement | null = null;
  private micData: Uint8Array<ArrayBuffer> | null = null;
  private remoteData: Uint8Array<ArrayBuffer> | null = null;

  async connect(_ctx: VoiceConnectContext): Promise<void> {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      throw Object.assign(new Error("Unsupported"), { code: "VOICE_UNSUPPORTED" });
    }
    await this.acquireStream();
  }

  async disconnect(): Promise<void> {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.micSource?.disconnect();
    this.micSource = null;
    this.playbackSource?.disconnect();
    this.playbackSource = null;
    this.micAnalyser = null;
    this.remoteAnalyser = null;
    this.micData = null;
    this.remoteData = null;
    void this.audioContext?.close();
    this.audioContext = null;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    if (this.playbackEl) {
      this.playbackEl.pause();
      this.playbackEl.src = "";
      this.playbackEl = null;
    }
  }

  getLocalStream(): MediaStream | null {
    return this.stream;
  }

  /** Shared element for NPC TTS; honors setAudioOutput sink. */
  getPlaybackElement(): HTMLAudioElement {
    if (typeof document === "undefined") {
      throw Object.assign(new Error("No document"), { code: "VOICE_UNSUPPORTED" });
    }
    this.ensureAudioContext();
    if (!this.playbackEl) {
      this.playbackEl = document.createElement("audio");
      this.playbackEl.preload = "auto";
      void this.applySinkId(this.playbackEl);
    }
    this.ensurePlaybackGraph();
    return this.playbackEl;
  }

  async setMuted(muted: boolean): Promise<void> {
    this.muted = muted;
    for (const track of this.stream?.getAudioTracks() ?? []) {
      track.enabled = !muted;
    }
  }

  async listAudioInputs(): Promise<MediaDeviceInfoLike[]> {
    if (typeof navigator === "undefined" || !navigator.mediaDevices) return [];
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices
      .filter((d) => d.kind === "audioinput")
      .map((d) => ({
        deviceId: d.deviceId,
        kind: d.kind,
        label: d.label || "Microphone",
        groupId: d.groupId,
      }));
  }

  async listAudioOutputs(): Promise<MediaDeviceInfoLike[]> {
    if (typeof navigator === "undefined" || !navigator.mediaDevices) return [];
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices
      .filter((d) => d.kind === "audiooutput")
      .map((d) => ({
        deviceId: d.deviceId,
        kind: d.kind,
        label: d.label || "Speaker",
        groupId: d.groupId,
      }));
  }

  async setAudioInput(deviceId: string): Promise<void> {
    await this.acquireStream(deviceId);
  }

  async setAudioOutput(deviceId: string): Promise<void> {
    this.outputDeviceId = deviceId;
    if (this.playbackEl) await this.applySinkId(this.playbackEl);
  }

  onLevel(cb: (level: number) => void): () => void {
    this.levelHandlers.add(cb);
    return () => this.levelHandlers.delete(cb);
  }

  onRemoteLevel(cb: (level: number) => void): () => void {
    this.remoteLevelHandlers.add(cb);
    return () => this.remoteLevelHandlers.delete(cb);
  }

  onRemoteAudio(cb: (stream: MediaStream) => void): () => void {
    this.remoteHandlers.add(cb);
    return () => this.remoteHandlers.delete(cb);
  }

  async publishLocalAudio(_stream: MediaStream): Promise<void> {
    // Local-only adapter — stream already open on connect
  }

  /** Instant level 0–1 from the live analyser (for barge-in). */
  getInstantLevel(): number {
    if (!this.micAnalyser || this.muted || !this.micData) return 0;
    this.micAnalyser.getByteFrequencyData(this.micData);
    return averageLevel(this.micData);
  }

  private async acquireStream(deviceId?: string): Promise<void> {
    const constraints: MediaStreamConstraints = {
      audio: deviceId ? { deviceId: { exact: deviceId } } : true,
    };
    const next = await navigator.mediaDevices.getUserMedia(constraints);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = next;
    for (const track of next.getAudioTracks()) {
      track.enabled = !this.muted;
    }
    this.startMicMeter(next);
  }

  private async applySinkId(el: HTMLAudioElement): Promise<void> {
    if (!this.outputDeviceId) return;
    const withSink = el as HTMLAudioElement & {
      setSinkId?: (id: string) => Promise<void>;
    };
    if (typeof withSink.setSinkId === "function") {
      try {
        await withSink.setSinkId(this.outputDeviceId);
      } catch {
        // Unsupported sink — ignore
      }
    }
    // After MediaElementSource routing, sink often lives on the AudioContext.
    const ctx = this.audioContext as (AudioContext & {
      setSinkId?: (id: string) => Promise<void>;
    }) | null;
    if (ctx && typeof ctx.setSinkId === "function") {
      try {
        await ctx.setSinkId(this.outputDeviceId);
      } catch {
        // Unsupported — ignore
      }
    }
  }

  private ensureAudioContext(): AudioContext | null {
    if (typeof AudioContext === "undefined") return null;
    if (!this.audioContext || this.audioContext.state === "closed") {
      // Element can only have one MediaElementSource lifetime — drop if bound.
      const dropPlaybackEl = this.playbackSource !== null;
      this.audioContext = new AudioContext();
      this.micSource = null;
      this.playbackSource = null;
      this.micAnalyser = null;
      this.remoteAnalyser = null;
      this.micData = null;
      this.remoteData = null;
      if (dropPlaybackEl && this.playbackEl) {
        this.playbackEl.pause();
        this.playbackEl.src = "";
        this.playbackEl = null;
      }
    }
    return this.audioContext;
  }

  private ensurePlaybackGraph(): void {
    const ctx = this.ensureAudioContext();
    if (!ctx || !this.playbackEl || this.playbackSource) return;
    const source = ctx.createMediaElementSource(this.playbackEl);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    source.connect(analyser);
    analyser.connect(ctx.destination);
    this.playbackSource = source;
    this.remoteAnalyser = analyser;
    this.remoteData = new Uint8Array(analyser.frequencyBinCount) as Uint8Array<ArrayBuffer>;
    void ctx.resume();
    this.startTick();
  }

  private startMicMeter(stream: MediaStream): void {
    const ctx = this.ensureAudioContext();
    if (!ctx) return;

    this.micSource?.disconnect();
    const source = ctx.createMediaStreamSource(stream);
    this.micSource = source;

    if (!this.micAnalyser) {
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      this.micAnalyser = analyser;
      this.micData = new Uint8Array(analyser.frequencyBinCount) as Uint8Array<ArrayBuffer>;
    }
    source.connect(this.micAnalyser);
    void ctx.resume();
    this.startTick();
  }

  private startTick(): void {
    if (this.raf) return;
    const tick = () => {
      if (!this.micAnalyser && !this.remoteAnalyser) {
        this.raf = 0;
        return;
      }

      if (this.micAnalyser && this.micData) {
        this.micAnalyser.getByteFrequencyData(this.micData);
        const level = this.muted ? 0 : averageLevel(this.micData);
        for (const h of this.levelHandlers) h(level);
      }

      if (this.remoteAnalyser && this.remoteData) {
        this.remoteAnalyser.getByteFrequencyData(this.remoteData);
        const remoteLevel = averageLevel(this.remoteData);
        for (const h of this.remoteLevelHandlers) h(remoteLevel);
      }

      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }
}

function averageLevel(data: Uint8Array<ArrayBuffer>): number {
  let sum = 0;
  for (let i = 0; i < data.length; i++) sum += data[i]!;
  return sum / (data.length || 1) / 255;
}
