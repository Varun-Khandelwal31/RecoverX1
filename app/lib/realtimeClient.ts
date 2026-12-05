"use client";

import type { RealtimeEventType } from "./server/realtime";

export interface ClientRealtimeMessage {
  type: RealtimeEventType;
  targetUsers?: string[];
  targetRole?: "patient" | "doctor" | "all";
  payload: unknown;
  timestamp: string;
}

/**
 * Subscribe to live server-sent events from /api/events.
 * Automatically reconnects on disconnect and dispatches clean typed callbacks.
 */
export function subscribeToRealtime(
  types: RealtimeEventType[],
  onEvent: (event: ClientRealtimeMessage) => void
): () => void {
  if (typeof window === "undefined" || typeof EventSource === "undefined") {
    return () => {};
  }

  let closed = false;
  let source: EventSource | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;

  const connect = () => {
    if (closed) return;
    source = new EventSource("/api/events");

    const handler = (e: MessageEvent) => {
      try {
        const parsed = JSON.parse(e.data) as ClientRealtimeMessage;
        onEvent(parsed);
      } catch {
        // ignore malformed chunk
      }
    };

    for (const t of types) {
      source.addEventListener(t, handler);
    }

    source.onerror = () => {
      source?.close();
      source = null;
      if (!closed) {
        retryTimer = setTimeout(connect, 4000);
      }
    };
  };

  connect();

  return () => {
    closed = true;
    if (retryTimer) clearTimeout(retryTimer);
    source?.close();
  };
}
