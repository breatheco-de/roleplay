import type { RoleplayEvent } from "@breatheco-de/roleplay-core";

export interface HostAdapter {
  publish(event: RoleplayEvent): void;
}

export type CallbackHostHandlers = {
  onReady?: (e: Extract<RoleplayEvent, { type: "session:ready" }>) => void;
  onStart?: (e: Extract<RoleplayEvent, { type: "session:start" }>) => void;
  onFormatSelected?: (e: Extract<RoleplayEvent, { type: "session:format_selected" }>) => void;
  onCheckpoint?: (e: Extract<RoleplayEvent, { type: "checkpoint:completed" }>) => void;
  onComplete?: (e: Extract<RoleplayEvent, { type: "rubric:final" }>) => void;
  onEnd?: (e: Extract<RoleplayEvent, { type: "session:end" }>) => void;
  onError?: (e: Extract<RoleplayEvent, { type: "session:error" }>) => void;
};

export function createCallbackAdapter(handlers: CallbackHostHandlers): HostAdapter {
  return {
    publish(event) {
      switch (event.type) {
        case "session:ready":
          handlers.onReady?.(event);
          break;
        case "session:start":
          handlers.onStart?.(event);
          break;
        case "session:format_selected":
          handlers.onFormatSelected?.(event);
          break;
        case "checkpoint:completed":
          handlers.onCheckpoint?.(event);
          break;
        case "rubric:final":
          handlers.onComplete?.(event);
          break;
        case "session:end":
          handlers.onEnd?.(event);
          break;
        case "session:error":
          handlers.onError?.(event);
          break;
        default:
          break;
      }
    },
  };
}

export function createPostMessageAdapter(options: {
  targetOrigin: string;
  emitTokensToHost?: boolean;
}): HostAdapter {
  const map: Record<string, string> = {
    "session:ready": "roleplay:ready",
    "session:start": "roleplay:start",
    "session:format_selected": "roleplay:format_selected",
    "checkpoint:completed": "roleplay:checkpoint",
    "rubric:final": "roleplay:complete",
    "session:end": "roleplay:end",
    "session:error": "roleplay:error",
  };

  return {
    publish(event) {
      if (typeof window === "undefined" || !window.parent || window.parent === window) return;
      if (event.type === "turn:npc_token" && !options.emitTokensToHost) return;
      const type = map[event.type];
      if (!type) return;
      window.parent.postMessage({ protocolVersion: 1, type, event }, options.targetOrigin);
    },
  };
}
