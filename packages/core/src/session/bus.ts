import type { RoleplayEvent, RoleplayEventType } from "./events.js";

export type EventHandler<T extends RoleplayEvent = RoleplayEvent> = (event: T) => void;

export class EventBus {
  private handlers = new Map<string, Set<EventHandler>>();
  private anyHandlers = new Set<EventHandler>();

  on<T extends RoleplayEventType>(
    type: T,
    handler: EventHandler<Extract<RoleplayEvent, { type: T }>>,
  ): () => void {
    let set = this.handlers.get(type);
    if (!set) {
      set = new Set();
      this.handlers.set(type, set);
    }
    set.add(handler as EventHandler);
    return () => set!.delete(handler as EventHandler);
  }

  onAny(handler: EventHandler): () => void {
    this.anyHandlers.add(handler);
    return () => this.anyHandlers.delete(handler);
  }

  emit(event: RoleplayEvent): void {
    const set = this.handlers.get(event.type);
    if (set) {
      for (const handler of set) handler(event);
    }
    for (const handler of this.anyHandlers) handler(event);
  }

  clear(): void {
    this.handlers.clear();
    this.anyHandlers.clear();
  }
}
