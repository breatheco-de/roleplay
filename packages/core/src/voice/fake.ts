import type { MediaDeviceInfoLike, VoiceConnectContext, VoicePort } from "./port.js";

export class FakeVoiceAdapter implements VoicePort {
  connected = false;
  muted = false;
  audioInputId = "default-mic";
  private levelHandlers = new Set<(level: number) => void>();
  private remoteLevelHandlers = new Set<(level: number) => void>();
  private remoteHandlers = new Set<(stream: unknown) => void>();

  async connect(_ctx: VoiceConnectContext): Promise<void> {
    this.connected = true;
  }

  async disconnect(): Promise<void> {
    this.connected = false;
  }

  async setMuted(muted: boolean): Promise<void> {
    this.muted = muted;
  }

  async listAudioInputs(): Promise<MediaDeviceInfoLike[]> {
    return [
      { deviceId: "default-mic", kind: "audioinput", label: "Default Mic", groupId: "g1" },
      { deviceId: "headset-mic", kind: "audioinput", label: "Headset", groupId: "g2" },
    ];
  }

  async listAudioOutputs(): Promise<MediaDeviceInfoLike[]> {
    return [
      { deviceId: "default-speaker", kind: "audiooutput", label: "Default Speaker", groupId: "g1" },
    ];
  }

  async setAudioInput(deviceId: string): Promise<void> {
    this.audioInputId = deviceId;
  }

  async setAudioOutput(_deviceId: string): Promise<void> {}

  onLevel(cb: (level: number) => void): () => void {
    this.levelHandlers.add(cb);
    return () => this.levelHandlers.delete(cb);
  }

  onRemoteLevel(cb: (level: number) => void): () => void {
    this.remoteLevelHandlers.add(cb);
    return () => this.remoteLevelHandlers.delete(cb);
  }

  onRemoteAudio(cb: (stream: unknown) => void): () => void {
    this.remoteHandlers.add(cb);
    return () => this.remoteHandlers.delete(cb);
  }

  async publishLocalAudio(_stream: unknown): Promise<void> {}

  /** Test helper */
  emitLevel(level: number): void {
    for (const h of this.levelHandlers) h(level);
  }

  /** Test helper */
  emitRemoteLevel(level: number): void {
    for (const h of this.remoteLevelHandlers) h(level);
  }
}
