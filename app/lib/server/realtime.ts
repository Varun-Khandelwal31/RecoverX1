import { EventEmitter } from "events";

export type RealtimeEventType =
  | "message"
  | "session"
  | "checkin"
  | "appointment"
  | "prescription"
  | "report"
  | "clinical_note"
  | "notification"
  | "profile";

export interface RealtimeEvent {
  type: RealtimeEventType;
  targetUsers?: string[]; // specific user IDs, or omit for role-wide/broadcast
  targetRole?: "patient" | "doctor" | "all";
  payload: unknown;
  timestamp: string;
}

const globalForRealtime = globalThis as unknown as {
  __recoverxBus?: EventEmitter;
};

function getBus(): EventEmitter {
  if (!globalForRealtime.__recoverxBus) {
    const bus = new EventEmitter();
    bus.setMaxListeners(200);
    globalForRealtime.__recoverxBus = bus;
  }
  return globalForRealtime.__recoverxBus;
}

export function emitRealtimeEvent(
  event: Omit<RealtimeEvent, "timestamp">
): void {
  const full: RealtimeEvent = {
    ...event,
    timestamp: new Date().toISOString(),
  };
  getBus().emit("event", full);
}

export function subscribeRealtimeEvents(
  listener: (event: RealtimeEvent) => void
): () => void {
  const bus = getBus();
  bus.on("event", listener);
  return () => {
    bus.off("event", listener);
  };
}
