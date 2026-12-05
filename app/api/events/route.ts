import { getAuthSession } from "@/app/lib/server/auth";
import { RealtimeEvent, subscribeRealtimeEvents } from "@/app/lib/server/realtime";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const session = getAuthSession();
  if (!session) {
    return new Response("Unauthorized", { status: 401 });
  }

  const encoder = new TextEncoder();
  let cleanup: (() => void) | null = null;

  const stream = new ReadableStream({
    start(controller) {
      const send = (event: string, data: unknown) => {
        try {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
          );
        } catch {
          // stream closed
        }
      };

      send("connected", { userId: session.id, role: session.role, ts: Date.now() });

      const unsubscribe = subscribeRealtimeEvents((ev: RealtimeEvent) => {
        const matchesUser = ev.targetUsers?.includes(session.id);
        const matchesRole =
          ev.targetRole === "all" || ev.targetRole === session.role;
        if (matchesUser || matchesRole) {
          send(ev.type, ev);
        }
      });

      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: keepalive ${Date.now()}\n\n`));
        } catch {
          clearInterval(heartbeat);
        }
      }, 20_000);

      cleanup = () => {
        clearInterval(heartbeat);
        unsubscribe();
      };

      req.signal.addEventListener("abort", () => {
        cleanup?.();
        try {
          controller.close();
        } catch {
          // ignore
        }
      });
    },
    cancel() {
      cleanup?.();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
