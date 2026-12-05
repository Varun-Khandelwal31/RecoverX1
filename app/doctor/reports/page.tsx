"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  FileText, Download, Search, CheckCircle2, Clock,
  AlertTriangle, Eye, ChevronRight, Stethoscope, Activity,
} from "lucide-react";
import { subscribeToRealtime } from "../../lib/realtimeClient";

type ReportStatus = "reviewed" | "pending" | "flagged";
type NoteType = "progress" | "concern" | "milestone";

type LiveReport = {
  id: string;
  user_id: string;
  patient_name: string;
  file_name: string;
  surgery_type: string;
  current_week: number;
  allowed_rom: { min: number; max: number };
  restrictions: string[];
  status: ReportStatus;
  ai_summary: string;
  created_at: string;
};

type LiveNote = {
  id: string;
  patient_id: string;
  patient_name?: string;
  author_name?: string;
  type: NoteType;
  note: string;
  created_at: string;
};

type PatientOption = { id: string; name: string };

const statusConfig: Record<ReportStatus, { label: string; bg: string; color: string; icon: React.ReactNode }> = {
  reviewed: { label: "Reviewed", bg: "var(--accent-light)",  color: "var(--accent-dark)",
    icon: <CheckCircle2 style={{ width: 12, height: 12 }} /> },
  pending:  { label: "Pending",  bg: "var(--warn-light)",    color: "var(--warn)",
    icon: <Clock style={{ width: 12, height: 12 }} /> },
  flagged:  { label: "Flagged",  bg: "var(--danger-light)",  color: "var(--danger)",
    icon: <AlertTriangle style={{ width: 12, height: 12 }} /> },
};

const noteConfig: Record<NoteType, { label: string; bg: string; border: string; color: string; emoji: string }> = {
  progress:  { label: "Progress",  bg: "var(--primary-light)",   border: "var(--primary-mid)",    color: "var(--primary)",    emoji: "📈" },
  concern:   { label: "Concern",   bg: "var(--danger-light)",    border: "rgba(217,64,64,0.25)",  color: "var(--danger)",     emoji: "⚠️" },
  milestone: { label: "Milestone", bg: "var(--accent-light)",    border: "rgba(14,168,116,0.25)", color: "var(--accent-dark)",emoji: "🏆" },
};

export default function ReportsPage() {
  const [tab, setTab] = useState<"reports" | "notes">("reports");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | ReportStatus>("all");
  const [expandedReport, setExpandedReport] = useState<string | null>(null);

  const [reports, setReports] = useState<LiveReport[]>([]);
  const [notes, setNotes] = useState<LiveNote[]>([]);
  const [patients, setPatients] = useState<PatientOption[]>([]);

  const [selectedPatientId, setSelectedPatientId] = useState("demo-patient-001");
  const [noteType, setNoteType] = useState<NoteType>("progress");
  const [newNote, setNewNote] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [repRes, noteRes, patRes] = await Promise.all([
        fetch("/api/reports", { cache: "no-store" }),
        fetch("/api/notes", { cache: "no-store" }),
        fetch("/api/patients", { cache: "no-store" }),
      ]);
      if (repRes.ok) {
        const d = await repRes.json();
        if (d.success && Array.isArray(d.reports)) setReports(d.reports);
      }
      if (noteRes.ok) {
        const d = await noteRes.json();
        if (d.success && Array.isArray(d.notes)) setNotes(d.notes);
      }
      if (patRes.ok) {
        const d = await patRes.json();
        if (d.success && Array.isArray(d.patients)) setPatients(d.patients);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadAll();
    const unsub = subscribeToRealtime(["report", "clinical_note"], () => loadAll());
    return () => unsub();
  }, [loadAll]);

  async function markReviewed(id: string) {
    const res = await fetch("/api/reports", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: "reviewed" }),
    });
    if (res.ok) {
      setReports((prev) => prev.map((r) => (r.id === id ? { ...r, status: "reviewed" } : r)));
    }
  }

  function downloadSummary(r: LiveReport) {
    const payload = JSON.stringify(r, null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${r.file_name.replace(/\.[^.]+$/, "")}-clinical-summary.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleSaveNote() {
    if (!newNote.trim() || savingNote) return;
    setSavingNote(true);
    try {
      const res = await fetch("/api/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patient_id: selectedPatientId,
          note: newNote.trim(),
          type: noteType,
        }),
      });
      if (res.ok) {
        const d = await res.json();
        if (d.success && d.note) {
          setNotes((prev) => [d.note, ...prev]);
          setNewNote("");
        }
      }
    } finally {
      setSavingNote(false);
    }
  }

  const filteredReports = reports.filter((r) => {
    const matchSearch =
      r.patient_name.toLowerCase().includes(search.toLowerCase()) ||
      r.surgery_type.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || r.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const filteredNotes = notes.filter(
    (n) =>
      (n.patient_name || "").toLowerCase().includes(search.toLowerCase()) ||
      n.note.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="animate-in fade-in duration-500 max-w-7xl mx-auto flex flex-col gap-8 pb-12">
      <section>
        <h2 style={{ fontFamily: "var(--font-display)", fontSize: 28, fontWeight: 800, color: "var(--text-1)", marginBottom: 4 }}>
          Medical Reports & Clinical Notes
        </h2>
        <p style={{ fontSize: 14, color: "var(--text-2)" }}>
          Review patient-uploaded surgical reports and record clinical notes synced in real time.
        </p>
      </section>

      <section style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16 }}>
        {[
          { label: "Total Reports",    value: reports.length, color: "var(--primary)", icon: "📄" },
          { label: "Reviewed",         value: reports.filter((r) => r.status === "reviewed").length, color: "var(--accent)", icon: "✅" },
          { label: "Pending Review",   value: reports.filter((r) => r.status === "pending").length,  color: "var(--warn)", icon: "⏳" },
          { label: "Flagged / Concern",value: reports.filter((r) => r.status === "flagged").length,  color: "var(--danger)", icon: "⚠️" },
        ].map((s) => (
          <div key={s.label} style={{ background: "#fff", border: "1px solid var(--border)", borderRadius: "var(--r-lg)", padding: "18px 20px", boxShadow: "var(--shadow-card)" }}>
            <div style={{ fontSize: 22, marginBottom: 6 }}>{s.icon}</div>
            <div style={{ fontFamily: "var(--font-display)", fontSize: 30, fontWeight: 800, color: s.color, lineHeight: 1, marginBottom: 4 }}>{s.value}</div>
            <div style={{ fontSize: 12, color: "var(--text-3)" }}>{s.label}</div>
          </div>
        ))}
      </section>

      <div style={{ display: "flex", borderBottom: "1px solid var(--border)" }}>
        {(["reports", "notes"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            style={{
              padding: "10px 24px", fontSize: 14, fontWeight: 600, cursor: "pointer",
              background: "transparent", border: "none",
              borderBottom: `2px solid ${tab === t ? "var(--secondary)" : "transparent"}`,
              color: tab === t ? "var(--secondary)" : "var(--text-3)",
            }}
          >
            {t === "reports" ? `📋 Medical Reports (${reports.length})` : `📝 Clinical Notes (${notes.length})`}
          </button>
        ))}
      </div>

      <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: 240, position: "relative" }}>
          <Search style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", width: 16, height: 16, color: "var(--text-3)" }} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tab === "reports" ? "Search by patient or surgery..." : "Search notes..."}
            style={{ paddingLeft: "42px" }}
          />
        </div>
        {tab === "reports" && (
          <div style={{ display: "flex", gap: 6 }}>
            {(["all", "reviewed", "pending", "flagged"] as const).map((f) => (
              <button
                key={f}
                onClick={() => setStatusFilter(f)}
                style={{
                  padding: "8px 14px", borderRadius: "var(--r-full)", fontSize: 12, fontWeight: 600,
                  cursor: "pointer", textTransform: "capitalize",
                  border: `1px solid ${statusFilter === f ? "var(--secondary)" : "var(--border)"}`,
                  background: statusFilter === f ? "var(--secondary-light)" : "transparent",
                  color: statusFilter === f ? "var(--secondary)" : "var(--text-3)",
                }}
              >
                {f}
              </button>
            ))}
          </div>
        )}
      </div>

      {tab === "reports" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {filteredReports.length === 0 ? (
            <div style={{ textAlign: "center", padding: "60px 0", color: "var(--text-3)" }}>
              <FileText style={{ width: 40, height: 40, margin: "0 auto 12px", opacity: 0.4 }} />
              <p style={{ fontSize: 15 }}>No reports match your filter.</p>
            </div>
          ) : (
            filteredReports.map((r) => {
              const st = statusConfig[r.status] || statusConfig.pending;
              const isOpen = expandedReport === r.id;
              return (
                <div key={r.id} style={{ background: "#fff", border: "1px solid var(--border)", borderRadius: "var(--r-xl)", boxShadow: "var(--shadow-card)", overflow: "hidden" }}>
                  <div
                    style={{ display: "flex", alignItems: "center", gap: 16, padding: "18px 22px", cursor: "pointer" }}
                    onClick={() => setExpandedReport(isOpen ? null : r.id)}
                  >
                    <div style={{ width: 42, height: 42, borderRadius: "50%", background: "linear-gradient(135deg, var(--secondary-light), var(--primary-light))", border: "2px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "var(--font-display)", fontSize: 13, fontWeight: 800, color: "var(--secondary)", flexShrink: 0 }}>
                      {r.patient_name.split(" ").map((n) => n[0]).join("").slice(0, 2)}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                        <span style={{ fontSize: 15, fontWeight: 700, color: "var(--text-1)" }}>{r.patient_name}</span>
                        <span style={{ display: "flex", alignItems: "center", gap: 4, background: st.bg, color: st.color, padding: "3px 10px", borderRadius: 9999, fontSize: 11, fontWeight: 600 }}>
                          {st.icon} {st.label}
                        </span>
                      </div>
                      <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 2 }}>
                        {r.surgery_type} · Week {r.current_week} · {new Date(r.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--text-3)", flexShrink: 0 }}>
                      <FileText style={{ width: 13, height: 13 }} /> {r.file_name}
                    </div>
                    <div style={{ display: "flex", gap: 8, flexShrink: 0 }} onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => downloadSummary(r)}
                        title="Download Summary"
                        style={{ padding: "6px 10px", borderRadius: "var(--r-sm)", border: "1px solid var(--border)", background: "transparent", cursor: "pointer", color: "var(--text-3)" }}
                      >
                        <Download style={{ width: 13, height: 13 }} />
                      </button>
                      <Link
                        href={`/doctor/patients/${r.user_id}`}
                        style={{ padding: "6px 10px", borderRadius: "var(--r-sm)", border: "1px solid var(--border)", background: "var(--primary-light)", color: "var(--primary)", display: "flex", alignItems: "center", gap: 4, fontSize: 12, textDecoration: "none" }}
                      >
                        <Eye style={{ width: 13, height: 13 }} /> Patient
                      </Link>
                      <ChevronRight style={{ width: 16, height: 16, color: "var(--text-3)", transform: isOpen ? "rotate(90deg)" : "none", transition: "transform 0.2s" }} />
                    </div>
                  </div>

                  {isOpen && (
                    <div style={{ borderTop: "1px solid var(--border)", background: "var(--bg-subtle)", padding: "20px 22px" }}>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 16, marginBottom: 16 }}>
                        <div style={{ background: "#fff", border: "1px solid var(--border)", borderRadius: "var(--r-md)", padding: "14px 16px" }}>
                          <div style={{ fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.8, color: "var(--text-3)", marginBottom: 6 }}>Surgery</div>
                          <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-1)" }}>{r.surgery_type}</div>
                        </div>
                        <div style={{ background: "#fff", border: "1px solid var(--border)", borderRadius: "var(--r-md)", padding: "14px 16px" }}>
                          <div style={{ fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.8, color: "var(--text-3)", marginBottom: 6 }}>Allowed ROM</div>
                          <div style={{ fontSize: 13, fontWeight: 600, color: "var(--primary)", fontFamily: "var(--font-data)" }}>
                            {r.allowed_rom?.min ?? 0}° – {r.allowed_rom?.max ?? 90}°
                          </div>
                        </div>
                        <div style={{ background: "#fff", border: "1px solid var(--border)", borderRadius: "var(--r-md)", padding: "14px 16px" }}>
                          <div style={{ fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.8, color: "var(--text-3)", marginBottom: 6 }}>Restrictions</div>
                          {(r.restrictions || []).map((res, i) => (
                            <div key={i} style={{ fontSize: 12, color: "var(--text-2)", marginBottom: 2 }}>• {res}</div>
                          ))}
                        </div>
                      </div>
                      <div style={{ background: "var(--primary-light)", border: "1px solid var(--primary-mid)", borderRadius: "var(--r-md)", padding: "12px 16px" }}>
                        <div style={{ fontSize: 11, fontWeight: 700, color: "var(--primary)", textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 4 }}>AI Clinical Summary</div>
                        <p style={{ fontSize: 13, color: "var(--text-2)", lineHeight: 1.6 }}>{r.ai_summary}</p>
                      </div>
                      {r.status !== "reviewed" && (
                        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 14 }}>
                          <button
                            onClick={() => markReviewed(r.id)}
                            style={{ display: "flex", alignItems: "center", gap: 6, padding: "9px 20px", borderRadius: "var(--r-full)", background: "var(--accent)", color: "#fff", border: "none", fontSize: 13, fontWeight: 600, cursor: "pointer" }}
                          >
                            <CheckCircle2 style={{ width: 14, height: 14 }} /> Mark as Reviewed
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === "notes" && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 380px", gap: 24, alignItems: "start" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {filteredNotes.map((n) => {
              const nc = noteConfig[n.type] || noteConfig.progress;
              return (
                <div key={n.id} style={{ background: "#fff", border: "1px solid var(--border)", borderRadius: "var(--r-xl)", padding: "20px 22px", boxShadow: "var(--shadow-card)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <div style={{ width: 36, height: 36, borderRadius: "50%", background: "linear-gradient(135deg, var(--secondary-light), var(--primary-light))", border: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700, color: "var(--secondary)" }}>
                        {(n.patient_name || "P").split(" ").map((w) => w[0]).join("").slice(0, 2)}
                      </div>
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 700, color: "var(--text-1)" }}>{n.patient_name || n.patient_id}</div>
                        <div style={{ fontSize: 11, color: "var(--text-3)" }}>
                          {new Date(n.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} · {n.author_name || "Dr. Meera Kapoor"}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span style={{ background: nc.bg, border: `1px solid ${nc.border}`, color: nc.color, padding: "3px 10px", borderRadius: 9999, fontSize: 11, fontWeight: 600 }}>
                        {nc.emoji} {nc.label}
                      </span>
                      <Link href={`/doctor/patients/${n.patient_id}`} style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, color: "var(--primary)", textDecoration: "none", padding: "4px 10px", borderRadius: "var(--r-full)", border: "1px solid var(--primary-mid)", background: "var(--primary-light)" }}>
                        <Activity style={{ width: 12, height: 12 }} /> View
                      </Link>
                    </div>
                  </div>
                  <p style={{ fontSize: 14, color: "var(--text-2)", lineHeight: 1.7, borderLeft: `3px solid ${nc.border}`, paddingLeft: 14 }}>
                    {n.note}
                  </p>
                </div>
              );
            })}
            {filteredNotes.length === 0 && (
              <div style={{ textAlign: "center", padding: "60px 0", color: "var(--text-3)" }}>
                <Stethoscope style={{ width: 40, height: 40, margin: "0 auto 12px", opacity: 0.4 }} />
                <p style={{ fontSize: 15 }}>No notes found.</p>
              </div>
            )}
          </div>

          <div style={{ background: "#fff", border: "1px solid var(--border)", borderRadius: "var(--r-xl)", padding: 24, boxShadow: "var(--shadow-card)", position: "sticky", top: 24 }}>
            <h3 style={{ fontFamily: "var(--font-display)", fontSize: 16, fontWeight: 700, color: "var(--text-1)", marginBottom: 18 }}>Add Clinical Note</h3>
            <div style={{ marginBottom: 14 }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: 0.8, display: "block", marginBottom: 6 }}>Patient</label>
              <select value={selectedPatientId} onChange={(e) => setSelectedPatientId(e.target.value)}>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div style={{ marginBottom: 14 }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: 0.8, display: "block", marginBottom: 6 }}>Category</label>
              <select value={noteType} onChange={(e) => setNoteType(e.target.value as NoteType)}>
                <option value="progress">Progress</option>
                <option value="milestone">Milestone</option>
                <option value="concern">Concern</option>
              </select>
            </div>
            <div style={{ marginBottom: 14 }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: 0.8, display: "block", marginBottom: 6 }}>Note</label>
              <textarea
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                rows={5}
                placeholder="Write your clinical observation..."
              />
            </div>
            <button
              onClick={handleSaveNote}
              disabled={!newNote.trim() || savingNote}
              className="btn-primary w-full py-3 text-sm"
            >
              {savingNote ? "Saving..." : "Save Note"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
