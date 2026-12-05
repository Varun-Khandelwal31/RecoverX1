"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Plus, Search, ChevronDown, ChevronRight, Trash2,
  CheckCircle2, Clock, Users, FileText, Zap, Shield, X,
} from "lucide-react";
import { subscribeToRealtime } from "../../lib/realtimeClient";

type Exercise = { name: string; key: string; sets: number; reps: number; targetAngle: number; frequency: string; notes?: string };
type Protocol = {
  id: string;
  name: string;
  category: string;
  duration: string;
  level: "Beginner" | "Intermediate" | "Advanced";
  exercises: Exercise[];
  description: string;
  tag: string;
};

type LivePrescription = {
  id: string;
  patient_id: string;
  exercise_name: string;
  exercise_key: string;
  target_angle: number;
  target_reps: number;
  sets: number;
  frequency: string;
  notes: string;
  created_at: string;
};

type PatientOption = { id: string; name: string; injury: string };

const TEMPLATES: Protocol[] = [
  {
    id: "proto-1",
    name: "ACL & TKR Phase 1",
    category: "Knee",
    duration: "Weeks 1–4",
    level: "Beginner",
    tag: "Knee",
    description: "Gentle ROM restoration and quad activation. Focus on swelling management and controlled flexion.",
    exercises: [
      { name: "Heel Slides", key: "heel-slides", sets: 3, reps: 12, targetAngle: 90, frequency: "2x daily" },
      { name: "Quad Sets", key: "quad-sets", sets: 3, reps: 15, targetAngle: 0, frequency: "3x daily", notes: "Hold 5s" },
      { name: "Straight Leg Raise", key: "straight-leg-raise", sets: 2, reps: 10, targetAngle: 45, frequency: "Daily" },
      { name: "Seated Knee Flexion", key: "knee-flexion", sets: 3, reps: 12, targetAngle: 90, frequency: "Daily" },
    ],
  },
  {
    id: "proto-2",
    name: "TKR Phase 2 Progression",
    category: "Knee",
    duration: "Weeks 5–10",
    level: "Intermediate",
    tag: "TKR",
    description: "Progressive flexion targets up to 115° with eccentric control and stability.",
    exercises: [
      { name: "Seated Knee Flexion", key: "knee-flexion", sets: 3, reps: 15, targetAngle: 115, frequency: "2x daily" },
      { name: "Heel Slides", key: "heel-slides", sets: 3, reps: 15, targetAngle: 110, frequency: "Daily" },
    ],
  },
  {
    id: "proto-3",
    name: "Rotator Cuff Mobility",
    category: "Shoulder",
    duration: "Weeks 6–12",
    level: "Advanced",
    tag: "Shoulder",
    description: "Progressive shoulder abduction and overhead stabilization.",
    exercises: [
      { name: "Shoulder Abduction", key: "shoulder-abduction", sets: 3, reps: 12, targetAngle: 110, frequency: "Daily" },
    ],
  },
];

const levelStyle: Record<string, { bg: string; color: string }> = {
  Beginner:     { bg: "var(--accent-light)",    color: "var(--accent-dark)" },
  Intermediate: { bg: "var(--primary-light)",   color: "var(--primary)" },
  Advanced:     { bg: "var(--danger-light)",     color: "var(--danger)" },
};

export default function PrescriptionsPage() {
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<"protocols" | "assignments">("assignments");
  const [openProtoId, setOpenProtoId] = useState<string | null>("proto-1");
  const [patients, setPatients] = useState<PatientOption[]>([]);
  const [prescriptions, setPrescriptions] = useState<LivePrescription[]>([]);
  const [toast, setToast] = useState("");

  const [showAssignModal, setShowAssignModal] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState("demo-patient-001");
  const [exerciseKey, setExerciseKey] = useState("knee-flexion");
  const [exerciseName, setExerciseName] = useState("Seated Knee Flexion");
  const [targetAngle, setTargetAngle] = useState(95);
  const [targetReps, setTargetReps] = useState(12);
  const [setsCount, setSetsCount] = useState(3);
  const [frequency, setFrequency] = useState("2x daily");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [pRes, rxRes] = await Promise.all([
        fetch("/api/patients", { cache: "no-store" }),
        fetch("/api/prescriptions?patientId=all", { cache: "no-store" }),
      ]);
      if (pRes.ok) {
        const pData = await pRes.json();
        if (pData.success && Array.isArray(pData.patients)) {
          setPatients(pData.patients);
        }
      }
      if (rxRes.ok) {
        const rData = await rxRes.json();
        if (rData.success && Array.isArray(rData.prescriptions)) {
          setPrescriptions(rData.prescriptions);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadData();
    const unsub = subscribeToRealtime(["prescription", "profile"], () => loadData());
    return () => unsub();
  }, [loadData]);

  const patientNameMap = Object.fromEntries(patients.map((p) => [p.id, p.name]));

  const notifyToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2800);
  };

  async function assignTemplateToPatient(proto: Protocol) {
    setSaving(true);
    try {
      for (const ex of proto.exercises) {
        await fetch("/api/prescriptions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            patient_id: selectedPatientId,
            exercise_name: ex.name,
            exercise_key: ex.key,
            target_angle: ex.targetAngle,
            target_reps: ex.reps,
            sets: ex.sets,
            frequency: ex.frequency,
            notes: ex.notes || proto.name,
          }),
        });
      }
      await loadData();
      setTab("assignments");
      notifyToast(`Assigned ${proto.name} to ${patientNameMap[selectedPatientId] || "patient"} ✓`);
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateCustom(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/prescriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patient_id: selectedPatientId,
          exercise_name: exerciseName,
          exercise_key: exerciseKey,
          target_angle: targetAngle,
          target_reps: targetReps,
          sets: setsCount,
          frequency,
          notes,
        }),
      });
      if (res.ok) {
        setShowAssignModal(false);
        setNotes("");
        await loadData();
        notifyToast("Prescription saved & synced live ✓");
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/prescriptions?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      setPrescriptions((prev) => prev.filter((p) => p.id !== id));
      notifyToast("Prescription removed");
    }
  }

  const filteredTemplates = TEMPLATES.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.category.toLowerCase().includes(search.toLowerCase()) ||
      p.tag.toLowerCase().includes(search.toLowerCase())
  );

  const filteredAssignments = prescriptions.filter((a) => {
    const pName = patientNameMap[a.patient_id] || a.patient_id;
    return (
      pName.toLowerCase().includes(search.toLowerCase()) ||
      a.exercise_name.toLowerCase().includes(search.toLowerCase())
    );
  });

  return (
    <div className="animate-in fade-in duration-500 max-w-7xl mx-auto flex flex-col gap-8 pb-12">
      <section style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
        <div>
          <h2 style={{ fontFamily: "var(--font-display)", fontSize: 28, fontWeight: 800, color: "var(--text-1)", marginBottom: 4 }}>
            Prescriptions & Protocols
          </h2>
          <p style={{ fontSize: 14, color: "var(--text-2)" }}>
            Assign live exercise targets that sync immediately to each patient&apos;s dashboard.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {toast && <span className="badge badge-green text-xs">{toast}</span>}
          <button
            onClick={() => setShowAssignModal(true)}
            style={{
              display: "flex", alignItems: "center", gap: 8,
              background: "var(--secondary)", color: "#fff",
              border: "none", borderRadius: "var(--r-full)",
              padding: "11px 22px", fontSize: 14, fontWeight: 600,
              cursor: "pointer", boxShadow: "0 4px 16px rgba(91,110,245,0.30)",
            }}
          >
            <Plus style={{ width: 16, height: 16 }} /> New Prescription
          </button>
        </div>
      </section>

      <section style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16 }}>
        {[
          { label: "Protocol Templates", value: TEMPLATES.length, icon: FileText, color: "blue" },
          { label: "Live Prescriptions", value: prescriptions.length, icon: CheckCircle2, color: "green" },
          { label: "Patients Covered", value: new Set(prescriptions.map((p) => p.patient_id)).size, icon: Zap, color: "purple" },
          { label: "Registered Patients", value: patients.length, icon: Shield, color: "amber" },
        ].map(({ label, value, icon: Icon, color }) => {
          const palette: Record<string, { bg: string; icon: string; border: string }> = {
            blue:   { bg: "var(--primary-light)",   icon: "var(--primary)",   border: "rgba(26,110,189,0.18)" },
            green:  { bg: "var(--accent-light)",    icon: "var(--accent)",    border: "rgba(14,168,116,0.18)" },
            amber:  { bg: "var(--warn-light)",      icon: "var(--warn)",      border: "rgba(232,147,10,0.18)" },
            purple: { bg: "var(--secondary-light)", icon: "var(--secondary)", border: "rgba(91,110,245,0.18)" },
          };
          const p = palette[color];
          return (
            <div key={label} style={{ background: "#fff", border: `1px solid ${p.border}`, borderRadius: "var(--r-lg)", padding: "18px 20px", boxShadow: "var(--shadow-card)" }}>
              <div style={{ width: 34, height: 34, borderRadius: 10, background: p.bg, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 12 }}>
                <Icon style={{ width: 16, height: 16, color: p.icon }} />
              </div>
              <div style={{ fontFamily: "var(--font-display)", fontSize: 30, fontWeight: 800, color: "var(--text-1)", lineHeight: 1, marginBottom: 4 }}>{value}</div>
              <div style={{ fontSize: 12, color: "var(--text-3)" }}>{label}</div>
            </div>
          );
        })}
      </section>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, borderBottom: "1px solid var(--border)" }}>
        <div style={{ display: "flex" }}>
          {(["assignments", "protocols"] as const).map((t) => (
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
              {t === "assignments" ? `👥 Live Assignments (${prescriptions.length})` : `📋 Clinical Templates (${TEMPLATES.length})`}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 pb-2">
          <span className="text-xs font-semibold text-[var(--text-3)]">Target Patient:</span>
          <select
            value={selectedPatientId}
            onChange={(e) => setSelectedPatientId(e.target.value)}
            className="text-xs rounded-full border border-[var(--border)] px-3 py-1.5 bg-white"
          >
            {patients.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>
      </div>

      <div style={{ position: "relative" }}>
        <Search style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", width: 16, height: 16, color: "var(--text-3)" }} />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search exercises or patients..."
          style={{ paddingLeft: "42px" }}
        />
      </div>

      {tab === "protocols" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {filteredTemplates.map((p) => {
            const open = openProtoId === p.id;
            const lv = levelStyle[p.level];
            return (
              <div key={p.id} style={{ background: "#fff", border: "1px solid var(--border)", borderRadius: "var(--r-xl)", boxShadow: "var(--shadow-card)", overflow: "hidden" }}>
                <div
                  style={{ padding: "20px 22px", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}
                  onClick={() => setOpenProtoId(open ? null : p.id)}
                >
                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
                      <div style={{ width: 36, height: 36, borderRadius: "var(--r-md)", background: "var(--secondary-light)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <FileText style={{ width: 16, height: 16, color: "var(--secondary)" }} />
                      </div>
                      <div>
                        <h3 style={{ fontFamily: "var(--font-display)", fontSize: 15, fontWeight: 700, color: "var(--text-1)" }}>{p.name}</h3>
                        <span style={{ fontSize: 11, color: "var(--text-3)" }}>{p.category} · {p.duration}</span>
                      </div>
                    </div>
                    <p style={{ fontSize: 12, color: "var(--text-2)", lineHeight: 1.6, maxWidth: 460 }}>{p.description}</p>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ background: lv.bg, color: lv.color, padding: "3px 10px", borderRadius: 9999, fontSize: 11, fontWeight: 600 }}>{p.level}</span>
                    {open ? <ChevronDown className="w-4 h-4 text-[var(--text-3)]" /> : <ChevronRight className="w-4 h-4 text-[var(--text-3)]" />}
                  </div>
                </div>

                {open && (
                  <div style={{ borderTop: "1px solid var(--border)", background: "var(--bg-subtle)", padding: "16px 22px" }}>
                    <div className="space-y-2 mb-4">
                      {p.exercises.map((ex, i) => (
                        <div key={i} className="bg-white border border-[var(--border)] rounded-lg px-4 py-2.5 flex items-center justify-between text-xs">
                          <span className="font-semibold text-[var(--text-1)]">{i + 1}. {ex.name}</span>
                          <span className="font-data text-[var(--primary)]">
                            {ex.sets} × {ex.reps} reps · Target {ex.targetAngle}° ({ex.frequency})
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="flex justify-end">
                      <button
                        onClick={() => assignTemplateToPatient(p)}
                        disabled={saving}
                        className="btn-primary px-5 py-2 text-xs inline-flex items-center gap-1.5"
                      >
                        <Users className="w-3.5 h-3.5" />
                        Assign Full Protocol to {patientNameMap[selectedPatientId] || "Patient"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {tab === "assignments" && (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "separate", borderSpacing: "0 8px" }}>
            <thead>
              <tr>
                {["Patient", "Exercise", "Target Angle", "Volume", "Frequency", "Assigned", "Actions"].map((h) => (
                  <th key={h} style={{ padding: "0 16px 8px", textAlign: "left", fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.8, color: "var(--text-3)" }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredAssignments.map((a) => (
                <tr key={a.id}>
                  <td style={{ padding: "14px 16px", background: "#fff", borderTop: "1px solid var(--border)", borderBottom: "1px solid var(--border)", borderLeft: "1px solid var(--border)", borderRadius: "var(--r-md) 0 0 var(--r-md)" }}>
                    <span style={{ fontSize: 14, fontWeight: 600, color: "var(--text-1)" }}>
                      {patientNameMap[a.patient_id] || a.patient_id}
                    </span>
                  </td>
                  <td style={{ padding: "14px 16px", background: "#fff", borderTop: "1px solid var(--border)", borderBottom: "1px solid var(--border)" }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text-1)" }}>{a.exercise_name}</span>
                    {a.notes && <div className="text-[11px] text-[var(--text-3)]">{a.notes}</div>}
                  </td>
                  <td style={{ padding: "14px 16px", background: "#fff", borderTop: "1px solid var(--border)", borderBottom: "1px solid var(--border)", fontFamily: "var(--font-data)", color: "var(--primary)", fontWeight: 600 }}>
                    {a.target_angle}°
                  </td>
                  <td style={{ padding: "14px 16px", background: "#fff", borderTop: "1px solid var(--border)", borderBottom: "1px solid var(--border)", fontSize: 13 }}>
                    {a.sets} × {a.target_reps} reps
                  </td>
                  <td style={{ padding: "14px 16px", background: "#fff", borderTop: "1px solid var(--border)", borderBottom: "1px solid var(--border)", fontSize: 12 }}>
                    <span className="badge badge-green">{a.frequency}</span>
                  </td>
                  <td style={{ padding: "14px 16px", background: "#fff", borderTop: "1px solid var(--border)", borderBottom: "1px solid var(--border)", fontSize: 12, color: "var(--text-3)" }}>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(a.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                    </span>
                  </td>
                  <td style={{ padding: "14px 16px", background: "#fff", borderTop: "1px solid var(--border)", borderBottom: "1px solid var(--border)", borderRight: "1px solid var(--border)", borderRadius: "0 var(--r-md) var(--r-md) 0" }}>
                    <button
                      onClick={() => handleDelete(a.id)}
                      title="Delete Prescription"
                      style={{ padding: "6px 10px", borderRadius: "var(--r-sm)", border: "1px solid var(--border)", background: "transparent", cursor: "pointer", color: "var(--danger)" }}
                    >
                      <Trash2 style={{ width: 13, height: 13 }} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showAssignModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="card max-w-md w-full p-6 bg-white border border-[var(--border)]">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display font-bold text-lg text-[var(--text-1)]">New Custom Prescription</h3>
              <button onClick={() => setShowAssignModal(false)}><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleCreateCustom} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-2)] mb-1">Patient</label>
                <select value={selectedPatientId} onChange={(e) => setSelectedPatientId(e.target.value)}>
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} — {p.injury}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-2)] mb-1">Exercise</label>
                <select
                  value={exerciseKey}
                  onChange={(e) => {
                    setExerciseKey(e.target.value);
                    const names: Record<string, string> = {
                      "knee-flexion": "Seated Knee Flexion",
                      "heel-slides": "Heel Slides",
                      "straight-leg-raise": "Straight Leg Raise",
                      "quad-sets": "Quad Sets",
                      "shoulder-abduction": "Shoulder Abduction",
                    };
                    setExerciseName(names[e.target.value] || "Seated Knee Flexion");
                  }}
                >
                  <option value="knee-flexion">Seated Knee Flexion</option>
                  <option value="heel-slides">Heel Slides</option>
                  <option value="straight-leg-raise">Straight Leg Raise</option>
                  <option value="quad-sets">Quad Sets</option>
                  <option value="shoulder-abduction">Shoulder Abduction</option>
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-2)] mb-1">Target °</label>
                  <input type="number" value={targetAngle} onChange={(e) => setTargetAngle(Number(e.target.value))} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-2)] mb-1">Reps</label>
                  <input type="number" value={targetReps} onChange={(e) => setTargetReps(Number(e.target.value))} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-2)] mb-1">Sets</label>
                  <input type="number" value={setsCount} onChange={(e) => setSetsCount(Number(e.target.value))} />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-2)] mb-1">Frequency</label>
                <input value={frequency} onChange={(e) => setFrequency(e.target.value)} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-2)] mb-1">Notes</label>
                <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Hold 3s at peak bend" />
              </div>
              <div className="flex gap-2 pt-2">
                <button type="submit" disabled={saving} className="btn-primary flex-1 py-2.5 text-sm">
                  {saving ? "Saving..." : "Assign Exercise"}
                </button>
                <button type="button" onClick={() => setShowAssignModal(false)} className="btn-ghost px-4 py-2.5 text-sm">
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
