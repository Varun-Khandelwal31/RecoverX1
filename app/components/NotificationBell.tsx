"use client";

import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { useRouter } from "next/navigation";
import { subscribeToRealtime } from "../lib/realtimeClient";

type NotificationType =
  | "GREAT_PROGRESS"
  | "PAIN_ALERT"
  | "REPORT_READY"
  | "MILESTONE"
  | "SESSION_REMINDER"
  | "STREAK"
  | "MESSAGE"
  | "APPOINTMENT";

type Notification = {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  time: number;
  href: string;
  read: boolean;
};

const meta: Record<NotificationType, { icon: string; color: string }> = {
  GREAT_PROGRESS: { icon: "🏆", color: "var(--accent)" },
  PAIN_ALERT: { icon: "⚠️", color: "var(--danger)" },
  REPORT_READY: { icon: "📄", color: "var(--primary)" },
  MILESTONE: { icon: "🎯", color: "var(--secondary)" },
  SESSION_REMINDER: { icon: "⏰", color: "var(--primary)" },
  STREAK: { icon: "🔥", color: "var(--warn)" },
  MESSAGE: { icon: "💬", color: "var(--primary)" },
  APPOINTMENT: { icon: "📅", color: "var(--accent)" },
};

function timeAgo(time: number) {
  const minutes = Math.max(1, Math.round((Date.now() - time) / 60_000));
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

function mapApiNotification(n: {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  href: string;
  read: boolean;
  created_at: string;
}): Notification {
  return {
    id: n.id,
    type: n.type in meta ? n.type : "SESSION_REMINDER",
    title: n.title,
    message: n.message,
    href: n.href || "/dashboard",
    read: Boolean(n.read),
    time: new Date(n.created_at).getTime() || Date.now(),
  };
}

export default function NotificationBell() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notification[]>([]);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const res = await fetch("/api/notifications");
        if (res.ok) {
          const data = await res.json();
          if (active && data.success && Array.isArray(data.notifications)) {
            setItems(data.notifications.map(mapApiNotification));
            return;
          }
        }
      } catch {
        // ignore
      }
      // Fallback to localStorage if unauthenticated
      try {
        const raw = window.localStorage.getItem("antigravity-notifications");
        if (raw && active) setItems(JSON.parse(raw));
      } catch {
        // ignore
      }
    }

    load();

    const unsub = subscribeToRealtime(["notification"], (ev) => {
      if (ev.payload && typeof ev.payload === "object") {
        const mapped = mapApiNotification(ev.payload as Parameters<typeof mapApiNotification>[0]);
        setItems((prev) => [mapped, ...prev.filter((p) => p.id !== mapped.id)].slice(0, 30));
      }
    });

    const onLocalPush = () => load();
    window.addEventListener("recoverx-notification", onLocalPush);

    return () => {
      active = false;
      unsub();
      window.removeEventListener("recoverx-notification", onLocalPush);
    };
  }, []);

  const unread = items.filter((item) => !item.read).length;

  async function markAllRead() {
    setItems((prev) => prev.map((item) => ({ ...item, read: true })));
    try {
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
    } catch {
      // ignore
    }
  }

  async function openNotification(item: Notification) {
    setItems((prev) =>
      prev.map((c) => (c.id === item.id ? { ...c, read: true } : c))
    );
    setOpen(false);
    try {
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id }),
      });
    } catch {
      // ignore
    }
    router.push(item.href);
  }

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((value) => !value)}
        className="relative text-[var(--text-2)] transition-colors hover:text-[var(--text-1)]"
        aria-label="Notifications"
      >
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute -right-2 -top-2 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[var(--danger)] px-1 font-data text-[10px] font-bold text-white shadow-[0_0_8px_var(--danger-glow)]">
            {unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-8 z-50 w-[340px] max-w-[calc(100vw-32px)] rounded-[var(--r-md)] border border-[var(--glass-border)] bg-[var(--glass-bg)] shadow-[var(--shadow-float)] backdrop-blur-[var(--glass-blur)]">
          <div className="flex items-center justify-between border-b border-[var(--border)] p-4">
            <h3 className="font-display text-sm font-semibold text-[var(--text-1)]">Notifications</h3>
            {unread > 0 && (
              <button onClick={markAllRead} className="text-xs text-[var(--primary)] hover:underline">
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-[360px] divide-y divide-[var(--border)] overflow-y-auto">
            {items.length === 0 ? (
              <div className="p-6 text-center text-xs text-[var(--text-3)]">
                No notifications yet.
              </div>
            ) : (
              items.map((item) => {
                const badge = meta[item.type] ?? meta.SESSION_REMINDER;
                return (
                  <button
                    key={item.id}
                    onClick={() => openNotification(item)}
                    className={`flex w-full items-start gap-3 p-4 text-left transition-colors hover:bg-white/[0.04] ${
                      item.read ? "opacity-75" : ""
                    }`}
                  >
                    <span className="mt-0.5 text-lg">{badge.icon}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate font-display text-sm font-medium text-[var(--text-1)]">
                          {item.title}
                        </span>
                        <span className="shrink-0 font-data text-[11px] text-[var(--text-3)]">
                          {timeAgo(item.time)}
                        </span>
                      </span>
                      <span className="mt-1 block text-xs leading-relaxed text-[var(--text-2)]">
                        {item.message}
                      </span>
                    </span>
                    {!item.read && (
                      <span
                        className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: badge.color }}
                      />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function createNotification(
  type: NotificationType,
  title: string,
  message: string,
  href = "/dashboard"
) {
  if (typeof window === "undefined") return;
  fetch("/api/notifications", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type, title, message, href }),
  })
    .then(() => {
      window.dispatchEvent(new CustomEvent("recoverx-notification"));
    })
    .catch(() => {});
}
