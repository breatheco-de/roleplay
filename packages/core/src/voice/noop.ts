import type { MediaDeviceInfoLike, VoiceConnectContext, VoicePort } from "./port.js";

/** Used in chat mode — never opens a media room. */
export class NoopVoiceAdapter implements VoicePort {
  async connect(_ctx: VoiceConnectContext): Promise<void> {}
  async disconnect(): Promise<void> {}
  async setMuted(_muted: boolean): Promise<void> {}
  async listAudioInputs(): Promise<MediaDeviceInfoLike[]> {
    return [];
  }
  async listAudioOutputs(): Promise<MediaDeviceInfoLike[]> {
    return [];
  }
  async setAudioInput(_deviceId: string): Promise<void> {}
  onLevel(_cb: (level: number) => void): () => void {
    return () => {};
  }
  onRemoteAudio(_cb: (stream: unknown) => void): () => void {
    return () => {};
  }
  async publishLocalAudio(_stream: unknown): Promise<void> {}
}
