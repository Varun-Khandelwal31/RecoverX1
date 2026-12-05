"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Search, Send, Phone, Video, MoreHorizontal,
  CheckCheck, Clock, RefreshCw,
} from "lucide-react";
import { fmtTime } from "../../lib/supabase";
import { subscribeToRealtime } from "../../lib/realtimeClient";
import { PATIENTS } from "../patients/data";

type Msg = { id: string; from: "doctor" | "patient"; text: string; time: string; read: boolean };
type Thread = {
  id: string;
  patientId: string;
  patientName: string;
  phone: string;
  injury: string;
  lastMsg: string;
  lastTime: string;
  unread: number;
  messages: Msg[];
};

const QUICK_REPLIES = [
  "How is your pain today (0–10)?",
  "Please complete today's session when you feel ready.",
  "I've reviewed your latest session — great progress!",
  "Please rest today and contact me if pain exceeds 7/10.",
  "Your protocol has been updated. Check your dashboard.",
];

const FALLBACK_THREADS: Thread[] = PATIENTS.map((p) => ({
  id: p.id === "p1" ? "demo-patient-001" : p.id,
  patientId: p.id === "p1" ? "demo-patient-001" : p.id,
  patientName: p.name,
  phone: p.phone || "+91 98765 43210",
  injury: `${p.injury} · W${p.week}`,
  lastMsg: "Click to view messages",
  lastTime: p.lastSession || "Active",
  unread: 0,
  messages: [],
}));

export default function MessagesPage() {
  const [threads, setThreads] = useState<Thread[]>(FALLBACK_THREADS);
  const [activeId, setActiveId] = useState<string>("demo-patient-001");
  const [search, setSearch] = useState("");
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const activeIdRef = useRef<string>(activeId);
  activeIdRef.current = activeId;

  const loadThreads = useCallback(async (selectQueryParam = false) => {
    try {
      const res = await fetch("/api/patients", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data.success && Array.isArray(data.patients) && data.patients.length > 0) {
        const mapped: Thread[] = data.patients.map(
          (p: { id: string; name: string; phone?: string; injury: string; week: number; lastSeen?: string }) => ({
            id: p.id,
            patientId: p.id,
            patientName: p.name,
            phone: p.phone || "+91 98765 43210",
            injury: `${p.injury} · W${p.week}`,
            lastMsg: "Click to view live messages",
            lastTime: p.lastSeen || "Active",
            unread: 0,
            messages: [],
          })
        );
        setThreads((prev) =>
          mapped.map((m) => {
            const existing = prev.find((e) => e.id === m.id);
            return existing && existing.messages.length > 0
              ? { ...m, messages: existing.messages, lastMsg: existing.lastMsg, lastTime: existing.lastTime, unread: existing.unread }
              : m;
          })
        );

        if (selectQueryParam && typeof window !== "undefined") {
          const params = new URLSearchParams(window.location.search);
          const qId = params.get("patientId");
          if (qId && mapped.some((m) => m.id === qId)) {
            setActiveId(qId);
          } else if (!mapped.some((m) => m.id === activeIdRef.current)) {
            setActiveId(mapped[0].id);
          }
        }
      }
    } catch {
      // keep fallback threads
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMessages = useCallback(async (patientId: string) => {
    if (!patientId) return;
    try {
      const res = await fetch(`/api/messages?peerId=${encodeURIComponent(patientId)}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data.success && Array.isArray(data.messages)) {
        const msgs: Msg[] = data.messages.map(
          (m: { id: string; from_role: string; text: string; created_at: string; read: boolean }) => ({
            id: String(m.id),
            from: m.from_role as "doctor" | "patient",
            text: m.text,
            time: fmtTime(m.created_at),
            read: Boolean(m.read),
          })
        );
        setThreads((prev) =>
          prev.map((t) =>
            t.id === patientId
              ? {
                  ...t,
                  messages: msgs,
                  unread: 0,
                  lastMsg: msgs.length ? msgs[msgs.length - 1].text : "No messages yet",
                  lastTime: msgs.length ? msgs[msgs.length - 1].time : t.lastTime,
                }
              : t
          )
        );
      }
    } catch {
      // ignore
    }
  }, []);

  // Load patient threads once on mount
  useEffect(() => {
    loadThreads(true);
  }, [loadThreads]);

  // Load active conversation & keep fresh via lightweight polling (works even on serverless)
  useEffect(() => {
    loadMessages(activeId);
    const poll = setInterval(() => loadMessages(activeId), 5000);
    return () => clearInterval(poll);
  }, [activeId, loadMessages]);

  // Live SSE updates for instant messages & newly registered patients
  useEffect(() => {
    const unsub = subscribeToRealtime(["message", "profile"], (ev) => {
      if (ev.type === "profile") {
        loadThreads(false);
        return;
      }
      const m = ev.payload as {
        id: string;
        from_user: string;
        to_user: string;
        from_role: "doctor" | "patient";
        text: string;
        created_at: string;
        read: boolean;
      };
      if (!m?.id) return;
      const peer = m.from_role === "patient" ? m.from_user : m.to_user;
      const formatted: Msg = {
        id: m.id,
        from: m.from_role,
        text: m.text,
        time: fmtTime(m.created_at),
        read: Boolean(m.read),
      };
      setThreads((prev) =>
        prev.map((t) => {
          if (t.id !== peer) return t;
          if (t.messages.some((ex) => ex.id === formatted.id)) return t;
          return {
            ...t,
            messages: [...t.messages, formatted],
            lastMsg: formatted.text,
            lastTime: formatted.time,
            unread: peer === activeIdRef.current ? 0 : t.unread + 1,
          };
        })
      );
    });
    return () => unsub();
  }, [loadThreads]);

  const active = threads.find((t) => t.id === activeId) ?? threads[0];
  const filtered = threads.filter(
    (t) =>
      t.patientName.toLowerCase().includes(search.toLowerCase()) ||
      t.injury.toLowerCase().includes(search.toLowerCase())
  );
  const totalUnread = threads.reduce((s, t) => s + t.unread, 0);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [active?.messages.length]);

  async function sendMessage() {
    const text = input.trim();
    if (!text || sending || !active) return;
    setSending(true);
    setErrorMsg("");

    const tempId = `temp-${Date.now()}`;
    const newMsg: Msg = {
      id: tempId,
      from: "doctor",
      text,
      time: new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }),
      read: false,
    };

    setThreads((prev) =>
      prev.map((t) =>
        t.id === active.id
          ? { ...t, messages: [...t.messages, newMsg], lastMsg: text, lastTime: "Just now" }
          : t
      )
    );
    setInput("");

    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to_user: active.id, text }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMsg(json.error || "Could not send message. Please sign in again.");
      } else if (json.message?.id) {
        setThreads((prev) =>
          prev.map((t) =>
            t.id === active.id
              ? {
                  ...t,
                  messages: t.messages.map((m) => (m.id === tempId ? { ...m, id: json.message.id } : m)),
                }
              : t
          )
        );
      }
    } catch {
      setErrorMsg("Network error while sending message.");
    } finally {
      setSending(false);
    }
  }

  async function scheduleQuickVideo() {
    if (!active) return;
    await fetch("/api/appointments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        patient_id: active.id,
        date: "Today",
        time: "04:00 PM",
        type: "Doctor Telehealth Follow-up",
        duration: "20 min",
      }),
    });
    setToast(`Video consult scheduled with ${active.patientName}`);
    setTimeout(() => setToast(""), 3000);
  }

  return (
    <div className="animate-in fade-in duration-500" style={{ height: "calc(100vh - 128px)", display: "flex", flexDirection: "column" }}>
      <div style={{ marginBottom: 16, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
        <div>
          <h2 style={{ fontFamily: "var(--font-display)", fontSize: 28, fontWeight: 800, color: "var(--text-1)", marginBottom: 4 }}>
            Messages
          </h2>
          <p style={{ fontSize: 14, color: "var(--text-2)" }}>
            Real-time communication with your patients.
            {totalUnread > 0 && (
              <span style={{ marginLeft: 8, background: "var(--danger)", color: "#fff", padding: "2px 8px", borderRadius: 9999, fontSize: 12, fontWeight: 600 }}>
                {totalUnread} unread
              </span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {errorMsg && <span className="badge badge-red text-xs">{errorMsg}</span>}
          {toast && <span className="badge badge-green text-xs">{toast}</span>}
        </div>
      </div>

      <div className="flex-1 grid grid-cols-1 md:grid-cols-[300px_1fr] bg-white border border-[var(--border)] rounded-[var(--r-xl)] shadow-[var(--shadow-card)] overflow-hidden min-h-0">
        {/* Thread list */}
        <div className="border-b md:border-b-0 md:border-r border-[var(--border)] flex flex-col overflow-hidden max-h-[240px] md:max-h-none">
          <div style={{ padding: "14px 14px 10px", borderBottom: "1px solid var(--border)" }}>
            <div style={{ position: "relative" }}>
              <Search style={{ position: "absolute", left: 11, top: "50%", transform: "translateY(-50%)", width: 14, height: 14, color: "var(--text-3)" }} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search patients..."
                style={{ padding: "8px 12px 8px 34px", borderRadius: "var(--r-md)", border: "1px solid var(--border)", background: "var(--bg-input)", fontSize: 13, width: "100%", outline: "none", color: "var(--text-1)" }}
              />
            </div>
          </div>

          <div style={{ flex: 1, overflowY: "auto" }}>
            {filtered.map((t) => (
              <div
                key={t.id}
                onClick={() => setActiveId(t.id)}
                style={{
                  padding: "13px 14px", cursor: "pointer", transition: "background 0.15s",
                  background: active?.id === t.id ? "var(--secondary-light)" : "transparent",
                  borderLeft: `3px solid ${active?.id === t.id ? "var(--secondary)" : "transparent"}`,
                  borderBottom: "1px solid #F0F4F8",
                }}
              >
                <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                  <div style={{ position: "relative", flexShrink: 0 }}>
                    <div style={{ width: 40, height: 40, borderRadius: "50%", background: "linear-gradient(135deg, var(--secondary-light), var(--primary-light))", border: "2px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "var(--font-display)", fontSize: 13, fontWeight: 800, color: "var(--secondary)" }}>
                      {t.patientName.split(" ").map((n) => n[0]).join("").slice(0, 2)}
                    </div>
                    {t.unread > 0 && (
                      <span style={{ position: "absolute", top: -3, right: -3, width: 16, height: 16, borderRadius: "50%", background: "var(--danger)", color: "#fff", fontSize: 9, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", border: "2px solid #fff" }}>
                        {t.unread}
                      </span>
                    )}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 2 }}>
                      <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text-1)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 130 }}>{t.patientName}</span>
                      <span style={{ fontSize: 10, color: "var(--text-3)", fontFamily: "var(--font-data)", flexShrink: 0 }}>{t.lastTime}</span>
                    </div>
                    <div style={{ fontSize: 11, color: "var(--text-3)", marginBottom: 2 }}>{t.injury}</div>
                    <div style={{ fontSize: 12, color: "var(--text-3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {t.lastMsg}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Chat panel */}
        <div style={{ display: "flex", flexDirection: "column", overflow: "hidden", minHeight: 0 }}>
          <div style={{ padding: "14px 20px", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div style={{ width: 40, height: 40, borderRadius: "50%", background: "linear-gradient(135deg, var(--secondary-light), var(--primary-light))", border: "2px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "var(--font-display)", fontSize: 13, fontWeight: 800, color: "var(--secondary)" }}>
                {active?.patientName.split(" ").map((n) => n[0]).join("").slice(0, 2)}
              </div>
              <div>
                <div style={{ fontSize: 15, fontWeight: 700, color: "var(--text-1)" }}>{active?.patientName || "Select a patient"}</div>
                <div style={{ fontSize: 11, color: "var(--text-3)" }}>{active?.injury}</div>
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              {loading && <RefreshCw style={{ width: 14, height: 14, color: "var(--text-3)", animation: "spin 1s linear infinite" }} />}
              <a
                href={active ? `tel:${active.phone}` : "#"}
                title="Call patient"
                style={{ width: 34, height: 34, borderRadius: "50%", border: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-3)" }}
              >
                <Phone style={{ width: 15, height: 15 }} />
              </a>
              <button
                onClick={scheduleQuickVideo}
                title="Schedule Video Consult"
                style={{ width: 34, height: 34, borderRadius: "50%", border: "1px solid var(--border)", background: "transparent", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-3)" }}
              >
                <Video style={{ width: 15, height: 15 }} />
              </button>
              {active && (
                <Link
                  href={`/doctor/patients/${active.id}`}
                  title="Open Patient Chart"
                  style={{ width: 34, height: 34, borderRadius: "50%", border: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-3)" }}
                >
                  <MoreHorizontal style={{ width: 15, height: 15 }} />
                </Link>
              )}
            </div>
          </div>

          <div style={{ flex: 1, overflowY: "auto", padding: "20px 20px 8px", display: "flex", flexDirection: "column", gap: 10 }}>
            {active?.messages.length === 0 ? (
              <div className="text-center py-12 text-xs text-[var(--text-3)]">
                No messages yet with {active.patientName}. Start the conversation below.
              </div>
            ) : (
              active?.messages.map((msg) => (
                <div key={msg.id} style={{ display: "flex", justifyContent: msg.from === "doctor" ? "flex-end" : "flex-start" }}>
                  <div style={{
                    maxWidth: "72%", padding: "10px 14px",
                    borderRadius: msg.from === "doctor" ? "var(--r-lg) var(--r-lg) 4px var(--r-lg)" : "var(--r-lg) var(--r-lg) var(--r-lg) 4px",
                    background: msg.from === "doctor" ? "var(--secondary)" : "var(--bg-subtle)",
                    color: msg.from === "doctor" ? "#fff" : "var(--text-1)",
                    border: msg.from === "doctor" ? "none" : "1px solid var(--border)",
                  }}>
                    <p style={{ fontSize: 14, lineHeight: 1.6, margin: 0 }}>{msg.text}</p>
                    <div style={{ display: "flex", alignItems: "center", gap: 4, marginTop: 4, justifyContent: "flex-end" }}>
                      <span style={{ fontSize: 10, opacity: 0.7 }}>{msg.time}</span>
                      {msg.from === "doctor" && (
                        msg.read ? <CheckCheck style={{ width: 12, height: 12, opacity: 0.8 }} /> : <Clock style={{ width: 11, height: 11, opacity: 0.6 }} />
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
            <div ref={bottomRef} />
          </div>

          <div style={{ padding: "6px 20px 0", display: "flex", gap: 6, overflowX: "auto", flexWrap: "nowrap" }}>
            {QUICK_REPLIES.map((qr, i) => (
              <button
                key={i}
                onClick={() => setInput(qr)}
                style={{ padding: "4px 12px", borderRadius: "var(--r-full)", border: "1px solid var(--border)", background: "var(--bg-subtle)", color: "var(--text-2)", fontSize: 11, fontWeight: 500, cursor: "pointer", whiteSpace: "nowrap", flexShrink: 0 }}
              >
                {qr}
              </button>
            ))}
          </div>

          <div style={{ padding: "10px 20px 14px", borderTop: "1px solid var(--border)", display: "flex", gap: 10, alignItems: "flex-end" }}>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
              placeholder="Type a message… (Enter to send, Shift+Enter for new line)"
              rows={2}
              style={{ flex: 1, padding: "10px 14px", borderRadius: "var(--r-lg)", border: "1.5px solid var(--border)", background: "var(--bg-input)", fontSize: 14, color: "var(--text-1)", resize: "none", outline: "none", fontFamily: "var(--font-body)", lineHeight: 1.5 }}
            />
            <button
              onClick={sendMessage}
              disabled={!input.trim() || sending}
              style={{ width: 44, height: 44, borderRadius: "50%", border: "none", background: input.trim() && !sending ? "var(--secondary)" : "var(--border)", color: input.trim() && !sending ? "#fff" : "var(--text-4)", cursor: input.trim() && !sending ? "pointer" : "not-allowed", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}
            >
              {sending ? <RefreshCw style={{ width: 16, height: 16, animation: "spin 1s linear infinite" }} /> : <Send style={{ width: 18, height: 18 }} />}
            </button>
          </div>
        </div>
      </div>

      <style jsx global>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}
