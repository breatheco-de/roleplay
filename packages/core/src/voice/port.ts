import type { SessionRef } from "../conversation/port.js";

export type VoiceConnectContext = {
  session: SessionRef;
  connection: {
    url?: string;
    token?: string;
    roomId?: string;
    [key: string]: unknown;
  };
  provider: string;
};

export interface VoicePort {
  connect(ctx: VoiceConnectContext): Promise<void>;
  disconnect(): Promise<void>;
  setMuted(muted: boolean): Promise<void>;
  listAudioInputs(): Promise<MediaDeviceInfoLike[]>;
  listAudioOutputs(): Promise<MediaDeviceInfoLike[]>;
  setAudioInput(deviceId: string): Promise<void>;
  setAudioOutput?(deviceId: string): Promise<void>;
  listVideoInputs?(): Promise<MediaDeviceInfoLike[]>;
  setCameraEnabled?(enabled: boolean): Promise<void>;
  setVideoInput?(deviceId: string): Promise<void>;
  /** Local mic level 0–1 (settings meter / user speaking UI). */
  onLevel(cb: (level: number) => void): () => void;
  /** Remote/agent playback level 0–1 (orb / AI speaking UI). Optional for chat/noop ports. */
  onRemoteLevel?(cb: (level: number) => void): () => void;
  onRemoteAudio(cb: (stream: MediaStreamLike) => void): () => void;
  publishLocalAudio(stream: MediaStreamLike): Promise<void>;
  /** Local mic stream for utterance capture (browser adapter). */
  getLocalStream?(): MediaStreamLike | null;
}

/** Narrow device shape so core does not depend on DOM typings in all environments. */
export type MediaDeviceInfoLike = {
  deviceId: string;
  kind: string;
  label: string;
  groupId: string;
};

export type MediaStreamLike = unknown;
