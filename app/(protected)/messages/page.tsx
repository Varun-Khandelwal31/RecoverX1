"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Send, Phone, Video, CheckCheck,
  ShieldCheck, FileText, Sparkles, Clock,
} from "lucide-react";
import { getUser } from "../../lib/auth";
import { subscribeToRealtime } from "../../lib/realtimeClient";

type Msg = {
  id: string;
  from: "doctor" | "patient";
  text: string;
  time: string;
  read: boolean;
};

type ClinicalNote = {
  id: string;
  note: string;
  type: string;
  created_at: string;
  author_name?: string;
};

const PATIENT_QUICK_QUESTIONS = [
  "Can I increase my target angle to 90°?",
  "Is mild tightness after exercise normal?",
  "Should I ice before or after my session?",
  "Request prescription refill for anti-inflammatory",
];

const DOCTOR_ID = "demo-doctor-001";

function formatMsgTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function PatientMessagesPage() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [input, setInput] = useState("");
  const [userName, setUserName] = useState("Patient");
  const [surgerySummary, setSurgerySummary] = useState("Total Knee Replacement (Week 3)");
  const [targetGoal, setTargetGoal] = useState("Reach 90° Flexion");
  const [doctorNotes, setDoctorNotes] = useState<ClinicalNote[]>([]);
  const [nextAppt, setNextAppt] = useState<string>("No upcoming visit");

  const [showConsultModal, setShowConsultModal] = useState(false);
  const [consultDate, setConsultDate] = useState("Tomorrow");
  const [consultSlot, setConsultSlot] = useState("10:30 AM");
  const [bookingConsult, setBookingConsult] = useState(false);
  const [consultBooked, setConsultBooked] = useState(false);

  const bottomRef = useRef<HTMLDivElement>(null);

  const loadThread = useCallback(async () => {
    try {
      const [msgRes, notesRes, apptRes] = await Promise.all([
        fetch(`/api/messages?peerId=${DOCTOR_ID}`, { cache: "no-store" }),
        fetch("/api/notes", { cache: "no-store" }),
        fetch("/api/appointments", { cache: "no-store" }),
      ]);

      if (msgRes.ok) {
        const data = await msgRes.json();
        if (data.success && Array.isArray(data.messages)) {
          setMessages(
            data.messages.map(
              (m: { id: string; from_role: "doctor" | "patient"; text: string; created_at: string; read: boolean }) => ({
                id: String(m.id),
                from: m.from_role,
                text: m.text,
                time: formatMsgTime(m.created_at),
                read: Boolean(m.read),
              })
            )
          );
        }
      }

      if (notesRes.ok) {
        const nData = await notesRes.json();
        if (nData.success && Array.isArray(nData.notes)) {
          setDoctorNotes(nData.notes);
        }
      }

      if (apptRes.ok) {
        const aData = await apptRes.json();
        if (aData.success && Array.isArray(aData.appointments) && aData.appointments.length > 0) {
          const first = aData.appointments[0];
          setNextAppt(`${first.date} · ${first.time}`);
        }
      }
    } catch {
      // ignore transient error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const u = getUser();
    if (u) {
      setUserName(u.name || "Patient");
      setSurgerySummary(`${u.surgeryType || "Post-Op Rehabilitation"} (Week ${u.week || 1})`);
      setTargetGoal(`Reach ${u.targetRom || 90}° Flexion`);
    }

    loadThread();
    const poll = setInterval(loadThread, 5000);

    const unsub = subscribeToRealtime(["message", "clinical_note", "appointment"], (ev) => {
      if (ev.type === "message" && ev.payload && typeof ev.payload === "object") {
        const m = ev.payload as {
          id: string;
          from_role: "doctor" | "patient";
          text: string;
          created_at: string;
          read: boolean;
        };
        setMessages((prev) => {
          if (prev.some((existing) => existing.id === m.id)) return prev;
          return [
            ...prev,
            {
              id: m.id,
              from: m.from_role,
              text: m.text,
              time: formatMsgTime(m.created_at),
              read: Boolean(m.read),
            },
          ];
        });
      } else {
        loadThread();
      }
    });

    return () => {
      clearInterval(poll);
      unsub();
    };
  }, [loadThread]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const handleSend = async (textToSend?: string) => {
    const text = (textToSend || input).trim();
    if (!text || sending) return;

    setSending(true);
    const tempId = `temp-${Date.now()}`;
    const optimistic: Msg = {
      id: tempId,
      from: "patient",
      text,
      time: new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }),
      read: false,
    };

    setMessages((prev) => [...prev, optimistic]);
    if (!textToSend) setInput("");

    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to_user: DOCTOR_ID,
          text,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.message) {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === tempId
                ? {
                    id: data.message.id,
                    from: "patient",
                    text: data.message.text,
                    time: formatMsgTime(data.message.created_at),
                    read: data.message.read,
                  }
                : m
            )
          );
        }
      }
    } catch {
      // keep optimistic message
    } finally {
      setSending(false);
    }
  };

  const handleBookTelehealth = async () => {
    setBookingConsult(true);
    try {
      const res = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          doctor_id: DOCTOR_ID,
          date: consultDate,
          time: consultSlot,
          type: "Telehealth Video Visit",
          duration: "20 min",
        }),
      });
      if (res.ok) {
        setConsultBooked(true);
        setNextAppt(`${consultDate} · ${consultSlot}`);
      }
    } catch {
      // ignore
    } finally {
      setBookingConsult(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto flex flex-col h-[calc(100vh-100px)] min-h-[580px] pb-6">
      {/* Header Bar */}
      <div className="card p-4 mb-4 flex flex-wrap items-center justify-between gap-4 border border-[var(--border)] shadow-sm">
        <div className="flex items-center gap-3.5">
          <div className="relative">
            <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-sky-600 to-emerald-600 flex items-center justify-center text-white font-bold text-lg shadow-md">
              MK
            </div>
            <span className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-white ring-1 ring-emerald-500" />
          </div>

          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display font-bold text-lg text-[var(--text-1)]">Dr. Meera Kapoor</h2>
              <span className="badge badge-green text-[11px] py-0.5">Live Clinical Care</span>
            </div>
            <p className="text-xs text-[var(--text-3)]">
              Apollo Orthopaedic Centre · Supervising Physician for {userName}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => {
              setConsultBooked(false);
              setShowConsultModal(true);
            }}
            className="btn-ghost text-xs px-3.5 py-2 inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700"
          >
            <Video className="w-4 h-4 text-sky-600" />
            Schedule Telehealth
          </button>
          <a
            href="tel:+919876500002"
            className="btn-ghost text-xs px-3.5 py-2 inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700"
          >
            <Phone className="w-4 h-4 text-emerald-600" />
            Call Clinic
          </a>
        </div>
      </div>

      {/* Main Chat Layout */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-4 min-h-0">
        {/* Messages Pane */}
        <div className="card flex flex-col overflow-hidden border border-[var(--border)] shadow-sm bg-[var(--bg-card)]">
          <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4">
            <div className="text-center my-2">
              <span className="text-[11px] font-mono uppercase tracking-widest text-[var(--text-3)] px-3 py-1 rounded-full bg-[var(--bg-subtle)] border border-[var(--border)]">
                Real-Time Physician Messaging Channel
              </span>
            </div>

            {loading ? (
              <div className="text-center py-8 text-xs text-[var(--text-3)]">
                Syncing secure message history...
              </div>
            ) : messages.length === 0 ? (
              <div className="text-center py-10 text-sm text-[var(--text-3)]">
                No messages yet. Send a message below to reach Dr. Meera Kapoor directly in real time.
              </div>
            ) : (
              messages.map((m) => {
                const isPatient = m.from === "patient";
                return (
                  <div
                    key={m.id}
                    className={`flex ${isPatient ? "justify-end" : "justify-start"} gap-2.5 items-end`}
                  >
                    {!isPatient && (
                      <div className="w-7 h-7 rounded-full bg-emerald-600 flex items-center justify-center text-white text-xs font-bold shrink-0 mb-1">
                        Dr
                      </div>
                    )}

                    <div
                      className={`max-w-[82%] md:max-w-[70%] rounded-2xl p-4 shadow-sm ${
                        isPatient
                          ? "bg-gradient-to-r from-sky-600 to-sky-700 text-white rounded-br-xs"
                          : "bg-slate-100 dark:bg-slate-800 text-[var(--text-1)] border border-[var(--border)] rounded-bl-xs"
                      }`}
                    >
                      <p className="text-sm leading-relaxed whitespace-pre-wrap">{m.text}</p>
                      <div
                        className={`text-[10px] mt-2 flex items-center justify-end gap-1.5 ${
                          isPatient ? "text-sky-200" : "text-[var(--text-3)]"
                        }`}
                      >
                        <span>{m.time}</span>
                        {isPatient &&
                          (m.read ? (
                            <CheckCheck className="w-3.5 h-3.5 text-sky-200" />
                          ) : (
                            <Clock className="w-3 h-3 text-sky-200/80" />
                          ))}
                      </div>
                    </div>
                  </div>
                );
              })
            )}

            <div ref={bottomRef} />
          </div>

          {/* Quick Questions */}
          <div className="p-3 border-t border-[var(--border)] bg-[var(--bg-subtle)] overflow-x-auto flex items-center gap-2">
            <span className="text-[11px] font-semibold text-[var(--text-3)] uppercase tracking-wider shrink-0 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-sky-500" /> Quick:
            </span>
            {PATIENT_QUICK_QUESTIONS.map((q) => (
              <button
                key={q}
                onClick={() => handleSend(q)}
                className="text-xs px-3 py-1.5 rounded-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-[var(--text-2)] hover:border-sky-500 hover:text-sky-500 whitespace-nowrap transition-all shrink-0"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Input Box */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-3.5 border-t border-[var(--border)] flex items-center gap-2 bg-[var(--bg-card)]"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type your message to Dr. Meera Kapoor..."
              className="flex-1 bg-[var(--bg-input)] border border-[var(--border)] text-[var(--text-1)] rounded-full px-4 py-2.5 text-sm focus:outline-none focus:border-[var(--primary)] transition-all"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              className="btn-primary rounded-full p-2.5 px-4 inline-flex items-center gap-1.5 disabled:opacity-50 text-sm shadow-md"
            >
              <span>{sending ? "Sending..." : "Send"}</span>
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>

        {/* Clinical Sidebar */}
        <div className="hidden lg:flex flex-col gap-4">
          <div className="card p-5 border border-[var(--border)]">
            <div className="flex items-center gap-2.5 mb-3">
              <ShieldCheck className="w-5 h-5 text-emerald-500" />
              <h3 className="font-display font-bold text-sm text-[var(--text-1)]">Care Team Summary</h3>
            </div>
            <div className="space-y-3 text-xs text-[var(--text-2)]">
              <div>
                <span className="text-[var(--text-3)] block text-[10px] uppercase tracking-wider font-semibold">
                  Surgical Protocol
                </span>
                <span className="font-medium text-[var(--text-1)]">{surgerySummary}</span>
              </div>
              <div>
                <span className="text-[var(--text-3)] block text-[10px] uppercase tracking-wider font-semibold">
                  Active Goal
                </span>
                <span className="font-medium text-[var(--text-1)]">{targetGoal}</span>
              </div>
              <div>
                <span className="text-[var(--text-3)] block text-[10px] uppercase tracking-wider font-semibold">
                  Next Follow-up
                </span>
                <span className="font-medium text-emerald-600 dark:text-emerald-400">{nextAppt}</span>
              </div>
            </div>
          </div>

          <div className="card p-5 border border-[var(--border)] bg-gradient-to-br from-sky-500/5 to-emerald-500/5">
            <div className="flex items-center gap-2 mb-2">
              <FileText className="w-4 h-4 text-sky-500" />
              <h4 className="font-display font-semibold text-xs text-[var(--text-1)]">Physician Notes</h4>
            </div>
            <p className="text-xs text-[var(--text-2)] leading-relaxed italic">
              {doctorNotes[0]?.note ||
                "No clinical notes recorded yet. Your doctor's latest feedback appears here automatically."}
            </p>
            <div className="mt-4 pt-3 border-t border-[var(--border)] flex justify-between items-center text-[11px]">
              <span className="text-[var(--text-3)]">
                {doctorNotes[0]
                  ? new Date(doctorNotes[0].created_at).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                    })
                  : "Live synced"}
              </span>
              <Link href="/reports" className="text-sky-600 font-semibold hover:underline">
                View Full Plan →
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Telehealth Modal */}
      {showConsultModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="card max-w-md w-full p-6 text-center border border-[var(--border)]">
            <div className="w-14 h-14 rounded-full bg-sky-500/10 text-sky-500 flex items-center justify-center mx-auto mb-4">
              <Video className="w-7 h-7" />
            </div>

            <h3 className="font-display font-bold text-xl text-[var(--text-1)] mb-2">
              Schedule Telehealth Video Visit
            </h3>
            <p className="text-xs text-[var(--text-2)] mb-5">
              Connect directly with Dr. Meera Kapoor for a 20-minute rehabilitation video consultation.
            </p>

            {consultBooked ? (
              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-sm font-semibold mb-4">
                ✓ Video consultation booked for {consultDate} at {consultSlot}!
              </div>
            ) : (
              <div className="space-y-3 mb-6 text-left text-xs">
                <div>
                  <label className="block font-semibold text-[var(--text-2)] mb-1">Day</label>
                  <select
                    value={consultDate}
                    onChange={(e) => setConsultDate(e.target.value)}
                    className="w-full"
                  >
                    <option value="Today">Today</option>
                    <option value="Tomorrow">Tomorrow</option>
                    <option value="In 2 Days">In 2 Days</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[var(--text-2)] mb-1">Time Slot</label>
                  <select
                    value={consultSlot}
                    onChange={(e) => setConsultSlot(e.target.value)}
                    className="w-full"
                  >
                    <option value="10:30 AM">10:30 AM</option>
                    <option value="02:00 PM">02:00 PM</option>
                    <option value="04:30 PM">04:30 PM</option>
                  </select>
                </div>
              </div>
            )}

            <div className="flex gap-2">
              {!consultBooked ? (
                <button
                  onClick={handleBookTelehealth}
                  disabled={bookingConsult}
                  className="btn-primary flex-1 py-2.5 text-sm"
                >
                  {bookingConsult ? "Booking..." : "Confirm Video Visit"}
                </button>
              ) : (
                <button
                  onClick={() => {
                    setShowConsultModal(false);
                    setConsultBooked(false);
                  }}
                  className="btn-primary flex-1 py-2.5 text-sm"
                >
                  Done
                </button>
              )}
              <button
                onClick={() => {
                  setShowConsultModal(false);
                  setConsultBooked(false);
                }}
                className="btn-ghost px-4 py-2.5 text-sm"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
