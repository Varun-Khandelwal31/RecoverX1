import fs from "fs";
import path from "path";
import { hashPasswordSecure, verifyPasswordSecure } from "./auth";

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: "patient" | "doctor";
  week: number;
  surgeryType?: string;
  surgeryDate?: string;
  side?: string;
  surgeon?: string;
  hospital?: string;
  plan?: string;
  accessCode?: string;
  targetRom?: number;
  currentRom?: number;
  phone?: string;
  dateOfBirth?: string;
  gender?: string;
  emergencyName?: string;
  emergencyPhone?: string;
  specialty?: string;
  regNumber?: string;
  telehealthEnabled?: boolean;
  consultSlotMinutes?: number;
  availabilityHours?: string;
  painAlertThreshold?: number;
  missedSessionsAlert?: number;
  romLagAlert?: boolean;
  avatarUrl?: string;
  createdAt: string;
}

export interface SessionRecord {
  id: number;
  user_id: string;
  exercise_name: string;
  exercise_key: string;
  achieved_angle: number;
  target_angle: number;
  avg_angle: number;
  rep_count: number;
  correct_reps: number;
  form_score: number;
  pain_before: number;
  pain_after: number;
  duration_seconds: number;
  status: "COMPLETED" | "ABANDONED";
  week_number: number;
  angle_log: { t: number; a: number }[];
  feedback_log: { text: string; type: string; t: number }[];
  compensations?: string[];
  started_at: string;
  ended_at: string;
}

export interface CheckinRecord {
  id: string;
  user_id: string;
  pain_score: number;
  swelling: "None" | "Mild" | "Moderate" | "Severe";
  mood: "Great" | "Good" | "Okay" | "Struggling";
  slept_well: boolean;
  notes: string;
  insight: string;
  created_at: string;
}

export interface MessageRecord {
  id: string;
  from_user: string;
  to_user: string;
  from_role: "doctor" | "patient";
  from_name: string;
  to_name: string;
  text: string;
  read: boolean;
  created_at: string;
}

export interface PrescriptionRecord {
  id: string;
  doctor_id: string;
  patient_id: string;
  exercise_name: string;
  exercise_key: string;
  target_angle: number;
  target_reps: number;
  sets: number;
  frequency: string;
  notes: string;
  created_at: string;
}

export interface AppointmentRecord {
  id: string;
  doctor_id: string;
  patient_id: string;
  patient_name: string;
  doctor_name: string;
  date: string;
  time: string;
  type: string;
  duration: string;
  status: "confirmed" | "completed" | "scheduled";
}

export interface DoctorRecord {
  id: string;
  name: string;
  specialty: "Physiotherapist" | "Orthopedic";
  rating: number;
  phone: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  distanceKm?: number;
  experienceYears: number;
  hospital: string;
  verified: boolean;
}

export interface ClinicalNoteRecord {
  id: string;
  doctor_id: string;
  patient_id: string;
  patient_name?: string;
  author_name?: string;
  note: string;
  type: "progress" | "concern" | "milestone";
  created_at: string;
}

export interface MedicalReportRecord {
  id: string;
  user_id: string;
  patient_name: string;
  file_name: string;
  surgery_type: string;
  surgery_date: string | null;
  surgeon_name: string | null;
  hospital: string | null;
  operated_side: string | null;
  current_week: number;
  prescribed_exercises: Array<{
    name: string;
    targetAngle: number | null;
    reps: number | null;
    sets: number | null;
    frequency: string;
  }>;
  allowed_rom: { min: number; max: number };
  weight_bearing: string;
  restrictions: string[];
  red_flags: string[];
  follow_up_date: string | null;
  notes: string;
  status: "reviewed" | "pending" | "flagged";
  ai_summary: string;
  created_at: string;
}

export interface EmergencyContactRecord {
  user_id: string;
  name: string;
  phone: string;
  updated_at: string;
}

export interface NotificationRecord {
  id: string;
  user_id: string;
  type: "GREAT_PROGRESS" | "PAIN_ALERT" | "REPORT_READY" | "MILESTONE" | "SESSION_REMINDER" | "STREAK" | "MESSAGE" | "APPOINTMENT";
  title: string;
  message: string;
  href: string;
  read: boolean;
  created_at: string;
}

export interface DatabaseSchema {
  users: UserRecord[];
  sessions: SessionRecord[];
  checkins: CheckinRecord[];
  messages: MessageRecord[];
  prescriptions: PrescriptionRecord[];
  appointments: AppointmentRecord[];
  doctors: DoctorRecord[];
  clinical_notes: ClinicalNoteRecord[];
  reports: MedicalReportRecord[];
  emergency_contacts: EmergencyContactRecord[];
  notifications: NotificationRecord[];
}

const IS_VERCEL = Boolean(process.env.VERCEL);
const SEED_FILE = path.join(process.cwd(), "data", "recoverx.db.json");
const DB_DIR = IS_VERCEL ? "/tmp" : path.join(process.cwd(), "data");
const DB_FILE = path.join(DB_DIR, "recoverx.db.json");

export function hashPassword(password: string): string {
  return hashPasswordSecure(password);
}

export function verifyPassword(password: string, storedHash: string): boolean {
  return verifyPasswordSecure(password, storedHash);
}

function getInitialData(): DatabaseSchema {
  const patientHash = hashPassword("password123");
  const doctorHash = hashPassword("password123");

  const users: UserRecord[] = [
    {
      id: "demo-patient-001",
      name: "Arjun Sharma",
      email: "arjun@recoverx.health",
      passwordHash: patientHash,
      role: "patient",
      week: 3,
      surgeryType: "Total Knee Replacement",
      surgeryDate: "2026-05-01",
      side: "Right",
      surgeon: "Dr. Meera Kapoor",
      hospital: "Apollo Orthopaedic Centre",
      plan: "pro",
      accessCode: "RX-2026",
      targetRom: 110,
      currentRom: 82,
      phone: "+91 98765 43210",
      createdAt: "2026-05-01T08:00:00.000Z",
    },
    {
      id: "demo-doctor-001",
      name: "Dr. Meera Kapoor",
      email: "dr.meera@recoverx.health",
      passwordHash: doctorHash,
      role: "doctor",
      week: 1,
      hospital: "Apollo Orthopaedic Centre",
      phone: "+91 98765 00002",
      createdAt: "2026-04-15T08:00:00.000Z",
    },
    {
      id: "p2",
      name: "Meera Iyer",
      email: "meera.iyer@example.com",
      passwordHash: patientHash,
      role: "patient",
      week: 6,
      surgeryType: "TKR – Post-op W6",
      surgeryDate: "2026-04-10",
      side: "Left",
      surgeon: "Dr. Meera Kapoor",
      hospital: "Apollo Orthopaedic Centre",
      targetRom: 90,
      currentRom: 68,
      phone: "+91 98765 11111",
      createdAt: "2026-04-10T08:00:00.000Z",
    },
    {
      id: "p3",
      name: "Rahul Verma",
      email: "rahul.verma@example.com",
      passwordHash: patientHash,
      role: "patient",
      week: 9,
      surgeryType: "Rotator Cuff – W9",
      surgeryDate: "2026-03-20",
      side: "Right",
      surgeon: "Dr. Meera Kapoor",
      hospital: "Apollo Orthopaedic Centre",
      targetRom: 100,
      currentRom: 95,
      phone: "+91 98765 22222",
      createdAt: "2026-03-20T08:00:00.000Z",
    },
    {
      id: "p4",
      name: "Sunita Pillai",
      email: "sunita.pillai@example.com",
      passwordHash: patientHash,
      role: "patient",
      week: 2,
      surgeryType: "Hip Replacement – W2",
      surgeryDate: "2026-05-14",
      side: "Left",
      surgeon: "Dr. Meera Kapoor",
      hospital: "Apollo Orthopaedic Centre",
      targetRom: 80,
      currentRom: 40,
      phone: "+91 98765 33333",
      createdAt: "2026-05-14T08:00:00.000Z",
    },
    {
      id: "p5",
      name: "Karan Mehta",
      email: "karan.mehta@example.com",
      passwordHash: patientHash,
      role: "patient",
      week: 4,
      surgeryType: "Patellar Tendon – W4",
      surgeryDate: "2026-04-28",
      side: "Right",
      surgeon: "Dr. Meera Kapoor",
      hospital: "Apollo Orthopaedic Centre",
      targetRom: 110,
      currentRom: 88,
      phone: "+91 98765 44444",
      createdAt: "2026-04-28T08:00:00.000Z",
    },
  ];

  const now = Date.now();
  const dayMs = 86400000;

  const sessions: SessionRecord[] = [
    {
      id: now - 3600000,
      user_id: "demo-patient-001",
      exercise_name: "Heel Slides",
      exercise_key: "heel-slides",
      achieved_angle: 82,
      target_angle: 90,
      avg_angle: 78,
      rep_count: 10,
      correct_reps: 9,
      form_score: 90,
      pain_before: 2,
      pain_after: 3,
      duration_seconds: 420,
      status: "COMPLETED",
      week_number: 3,
      angle_log: [
        { t: 0, a: 15 }, { t: 5000, a: 45 }, { t: 10000, a: 78 }, { t: 15000, a: 82 },
        { t: 20000, a: 80 }, { t: 25000, a: 82 }, { t: 30000, a: 20 },
      ],
      feedback_log: [
        { text: "Starting Heel Slides. Target angle is 90 degrees.", type: "encouragement", t: 100 },
        { text: "Target reached! Hold steady.", type: "encouragement", t: 15200 },
        { text: "Rep 10 complete, great form.", type: "encouragement", t: 410000 },
      ],
      started_at: new Date(now - 3600000).toISOString(),
      ended_at: new Date(now - 3180000).toISOString(),
    },
    {
      id: now - dayMs,
      user_id: "demo-patient-001",
      exercise_name: "Straight Leg Raise",
      exercise_key: "straight-leg-raise",
      achieved_angle: 42,
      target_angle: 45,
      avg_angle: 38,
      rep_count: 10,
      correct_reps: 8,
      form_score: 80,
      pain_before: 3,
      pain_after: 3,
      duration_seconds: 360,
      status: "COMPLETED",
      week_number: 3,
      angle_log: [
        { t: 0, a: 5 }, { t: 4000, a: 25 }, { t: 8000, a: 42 }, { t: 12000, a: 10 },
      ],
      feedback_log: [
        { text: "Target reached! Hold steady.", type: "encouragement", t: 8100 },
      ],
      started_at: new Date(now - dayMs).toISOString(),
      ended_at: new Date(now - dayMs + 360000).toISOString(),
    },
    {
      id: now - 2 * dayMs,
      user_id: "demo-patient-001",
      exercise_name: "Knee Flexion",
      exercise_key: "knee-flexion",
      achieved_angle: 80,
      target_angle: 90,
      avg_angle: 75,
      rep_count: 10,
      correct_reps: 8,
      form_score: 80,
      pain_before: 2,
      pain_after: 2,
      duration_seconds: 390,
      status: "COMPLETED",
      week_number: 3,
      angle_log: [],
      feedback_log: [],
      started_at: new Date(now - 2 * dayMs).toISOString(),
      ended_at: new Date(now - 2 * dayMs + 390000).toISOString(),
    },
    {
      id: now - 3 * dayMs,
      user_id: "demo-patient-001",
      exercise_name: "Quad Sets",
      exercise_key: "quad-sets",
      achieved_angle: 0,
      target_angle: 0,
      avg_angle: 2,
      rep_count: 10,
      correct_reps: 10,
      form_score: 100,
      pain_before: 2,
      pain_after: 2,
      duration_seconds: 300,
      status: "COMPLETED",
      week_number: 3,
      angle_log: [],
      feedback_log: [],
      started_at: new Date(now - 3 * dayMs).toISOString(),
      ended_at: new Date(now - 3 * dayMs + 300000).toISOString(),
    },
  ];

  const checkins: CheckinRecord[] = [
    {
      id: `chk-${now}`,
      user_id: "demo-patient-001",
      pain_score: 2,
      swelling: "Mild",
      mood: "Good",
      slept_well: true,
      notes: "Knee feels much looser this morning after yesterday's flexion work.",
      insight: "Consistent exercise streak is accelerating range of motion by 14% over baseline.",
      created_at: new Date(now - 14400000).toISOString(),
    },
    {
      id: `chk-${now - dayMs}`,
      user_id: "demo-patient-001",
      pain_score: 3,
      swelling: "Mild",
      mood: "Good",
      slept_well: true,
      notes: "Slight stiffness upon waking, resolved after 10 min cold compress.",
      insight: "Mild swelling is clinically normal for Week 3 post-op.",
      created_at: new Date(now - dayMs).toISOString(),
    },
  ];

  const messages: MessageRecord[] = [
    {
      id: "msg-1",
      from_user: "demo-patient-001",
      to_user: "demo-doctor-001",
      from_role: "patient",
      from_name: "Arjun Sharma",
      to_name: "Dr. Meera Kapoor",
      text: "Good morning Doctor Meera. I've been doing the heel slides and achieved 82 degrees today with minimal pain!",
      read: true,
      created_at: new Date(now - 7200000).toISOString(),
    },
    {
      id: "msg-2",
      from_user: "demo-doctor-001",
      to_user: "demo-patient-001",
      from_role: "doctor",
      from_name: "Dr. Meera Kapoor",
      to_name: "Arjun Sharma",
      text: "Excellent work Arjun! Reaching 82° in Week 3 puts you well on track for your 90° target next week. Keep maintaining that clean form and don't push past mild discomfort.",
      read: true,
      created_at: new Date(now - 5400000).toISOString(),
    },
  ];

  const prescriptions: PrescriptionRecord[] = [
    {
      id: "rx-1",
      doctor_id: "demo-doctor-001",
      patient_id: "demo-patient-001",
      exercise_name: "Heel Slides",
      exercise_key: "heel-slides",
      target_angle: 90,
      target_reps: 10,
      sets: 3,
      frequency: "2x daily",
      notes: "Hold at peak flexion for 3 seconds. Keep heel lightly touching the surface.",
      created_at: new Date(now - 7 * dayMs).toISOString(),
    },
    {
      id: "rx-2",
      doctor_id: "demo-doctor-001",
      patient_id: "demo-patient-001",
      exercise_name: "Straight Leg Raise",
      exercise_key: "straight-leg-raise",
      target_angle: 45,
      target_reps: 10,
      sets: 2,
      frequency: "Daily",
      notes: "Keep knee locked fully straight before initiating upward lift.",
      created_at: new Date(now - 7 * dayMs).toISOString(),
    },
    {
      id: "rx-3",
      doctor_id: "demo-doctor-001",
      patient_id: "demo-patient-001",
      exercise_name: "Quad Sets",
      exercise_key: "quad-sets",
      target_angle: 0,
      target_reps: 10,
      sets: 3,
      frequency: "3x daily",
      notes: "Press the back of the knee firmly into the mat for 5 full seconds.",
      created_at: new Date(now - 7 * dayMs).toISOString(),
    },
  ];

  const appointments: AppointmentRecord[] = [
    {
      id: "apt-1",
      doctor_id: "demo-doctor-001",
      patient_id: "demo-patient-001",
      patient_name: "Arjun Sharma",
      doctor_name: "Dr. Meera Kapoor",
      date: "Tomorrow",
      time: "09:00 AM",
      type: "Clinical ROM & Gait Assessment",
      duration: "25 min",
      status: "confirmed",
    },
    {
      id: "apt-2",
      doctor_id: "demo-doctor-001",
      patient_id: "p4",
      patient_name: "Sunita Pillai",
      doctor_name: "Dr. Meera Kapoor",
      date: "Tomorrow",
      time: "10:30 AM",
      type: "Pain & Swelling Review",
      duration: "30 min",
      status: "scheduled",
    },
    {
      id: "apt-3",
      doctor_id: "demo-doctor-001",
      patient_id: "p2",
      patient_name: "Meera Iyer",
      doctor_name: "Dr. Meera Kapoor",
      date: "May 24, 2026",
      time: "12:00 PM",
      type: "Protocol Adjustment",
      duration: "20 min",
      status: "confirmed",
    },
  ];

  const doctors: DoctorRecord[] = [
    {
      id: "doc-1",
      name: "Dr. Meera Kapoor",
      specialty: "Orthopedic",
      rating: 4.9,
      phone: "+91 98765 00002",
      address: "Apollo Orthopaedic Centre, MG Road",
      city: "Connaught Place, New Delhi",
      lat: 28.6315,
      lng: 77.2167,
      distanceKm: 1.8,
      experienceYears: 16,
      hospital: "Apollo Hospitals",
      verified: true,
    },
    {
      id: "doc-2",
      name: "Dr. Rajeshwar Sen",
      specialty: "Physiotherapist",
      rating: 4.8,
      phone: "+91 98765 00001",
      address: "MotionCure Advanced Physical Therapy, Civil Lines",
      city: "Civil Lines, New Delhi",
      lat: 28.6782,
      lng: 77.2215,
      distanceKm: 3.4,
      experienceYears: 12,
      hospital: "MotionCure Clinics",
      verified: true,
    },
    {
      id: "doc-3",
      name: "Dr. Ananya Deshmukh",
      specialty: "Physiotherapist",
      rating: 4.7,
      phone: "+91 98765 00003",
      address: "ActiveCare Sports & Post-Op Rehab Centre",
      city: "South Extension II, New Delhi",
      lat: 28.5684,
      lng: 77.2189,
      distanceKm: 4.6,
      experienceYears: 14,
      hospital: "ActiveCare Health",
      verified: true,
    },
    {
      id: "doc-4",
      name: "Dr. Vikramaditya Singhania",
      specialty: "Orthopedic",
      rating: 4.9,
      phone: "+91 98765 00004",
      address: "JointCare Joint Reconstruction Institute",
      city: "Saket, New Delhi",
      lat: 28.5244,
      lng: 77.2177,
      distanceKm: 6.8,
      experienceYears: 22,
      hospital: "Max Healthcare",
      verified: true,
    },
    {
      id: "doc-5",
      name: "Dr. Shweta Mukherjee",
      specialty: "Physiotherapist",
      rating: 4.6,
      phone: "+91 98765 00005",
      address: "RehabPlus Neuro & Ortho Physical Therapy",
      city: "Vasant Kunj, New Delhi",
      lat: 28.5398,
      lng: 77.1558,
      distanceKm: 8.2,
      experienceYears: 9,
      hospital: "Fortis Escorts",
      verified: true,
    },
  ];

  const clinical_notes: ClinicalNoteRecord[] = [
    {
      id: "note-1",
      doctor_id: "demo-doctor-001",
      patient_id: "demo-patient-001",
      patient_name: "Arjun Sharma",
      author_name: "Dr. Meera Kapoor",
      note: "Patient demonstrating solid quadriceps activation. Surgical incision well-healed, zero erythema. Range of motion has reached 82° active flexion. Cleared to advance heel slides to 95° target.",
      type: "progress",
      created_at: new Date(now - dayMs).toISOString(),
    },
    {
      id: "note-2",
      doctor_id: "demo-doctor-001",
      patient_id: "p4",
      patient_name: "Sunita Pillai",
      author_name: "Dr. Meera Kapoor",
      note: "Patient reports persistent discomfort and missed 3 recent sessions. Scheduled follow-up review.",
      type: "concern",
      created_at: new Date(now - 2 * dayMs).toISOString(),
    },
  ];

  const reports: MedicalReportRecord[] = [
    {
      id: "rep-1",
      user_id: "demo-patient-001",
      patient_name: "Arjun Sharma",
      file_name: "arjun-discharge-summary.pdf",
      surgery_type: "Total Knee Replacement",
      surgery_date: "2026-05-01",
      surgeon_name: "Dr. Meera Kapoor",
      hospital: "Apollo Orthopaedic Centre",
      operated_side: "RIGHT",
      current_week: 3,
      prescribed_exercises: [
        { name: "Heel Slides", targetAngle: 90, reps: 10, sets: 3, frequency: "2x daily" },
        { name: "Straight Leg Raise", targetAngle: 45, reps: 10, sets: 2, frequency: "Daily" },
        { name: "Quad Sets", targetAngle: 0, reps: 10, sets: 3, frequency: "3x daily" },
      ],
      allowed_rom: { min: 0, max: 95 },
      weight_bearing: "Weight-bearing as tolerated with walker",
      restrictions: ["Avoid pivoting on operated knee", "No deep squats until cleared"],
      red_flags: ["Fever > 38.5°C or wound drainage", "Sudden calf swelling"],
      follow_up_date: "2026-06-15",
      notes: "Post-op Day 21 milestone review. Progress active knee flexion toward 95°.",
      status: "reviewed",
      ai_summary: "Discharge letter processed. 3 exercises prescribed. ROM target 95°. No acute red flags.",
      created_at: new Date(now - 5 * dayMs).toISOString(),
    },
  ];

  const emergency_contacts: EmergencyContactRecord[] = [
    {
      user_id: "demo-patient-001",
      name: "Priya Sharma",
      phone: "+91 98765 11111",
      updated_at: new Date(now - 5 * dayMs).toISOString(),
    },
  ];

  const notifications: NotificationRecord[] = [
    {
      id: "notif-1",
      user_id: "demo-patient-001",
      type: "SESSION_REMINDER",
      title: "Today's Rehab Plan Ready",
      message: "Heel Slides (Target 90°) and Straight Leg Raise are queued for today.",
      href: "/session",
      read: false,
      created_at: new Date(now - 1800000).toISOString(),
    },
    {
      id: "notif-2",
      user_id: "demo-doctor-001",
      type: "PAIN_ALERT",
      title: "Patient Review Recommended",
      message: "Sunita Pillai has missed sessions — clinical follow-up scheduled.",
      href: "/doctor/patients/p4",
      read: false,
      created_at: new Date(now - 3600000).toISOString(),
    },
  ];

  return {
    users,
    sessions,
    checkins,
    messages,
    prescriptions,
    appointments,
    doctors,
    clinical_notes,
    reports,
    emergency_contacts,
    notifications,
  };
}

const globalForDb = globalThis as unknown as {
  __recoverxDb?: DatabaseSchema;
};

export function getDatabase(): DatabaseSchema {
  if (globalForDb.__recoverxDb) return globalForDb.__recoverxDb;

  try {
    if (!fs.existsSync(DB_DIR)) {
      fs.mkdirSync(DB_DIR, { recursive: true });
    }

    const sourceFile = fs.existsSync(DB_FILE)
      ? DB_FILE
      : fs.existsSync(SEED_FILE)
        ? SEED_FILE
        : null;

    if (!sourceFile) {
      const initial = getInitialData();
      fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), "utf8");
      globalForDb.__recoverxDb = initial;
      return initial;
    }

    const raw = fs.readFileSync(sourceFile, "utf8");
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    const defaults = getInitialData();
    const hydrated: DatabaseSchema = {
      users: parsed.users ?? defaults.users,
      sessions: parsed.sessions ?? defaults.sessions,
      checkins: parsed.checkins ?? defaults.checkins,
      messages: parsed.messages ?? defaults.messages,
      prescriptions: parsed.prescriptions ?? defaults.prescriptions,
      appointments: parsed.appointments ?? defaults.appointments,
      doctors: parsed.doctors ?? defaults.doctors,
      clinical_notes: parsed.clinical_notes ?? defaults.clinical_notes,
      reports: parsed.reports ?? defaults.reports,
      emergency_contacts: parsed.emergency_contacts ?? defaults.emergency_contacts,
      notifications: parsed.notifications ?? defaults.notifications,
    };
    globalForDb.__recoverxDb = hydrated;
    return hydrated;
  } catch (error) {
    console.warn("Database file read error, falling back to memory:", error);
    const initial = getInitialData();
    globalForDb.__recoverxDb = initial;
    return initial;
  }
}

export function saveDatabase(data: DatabaseSchema): void {
  globalForDb.__recoverxDb = data;
  try {
    if (!fs.existsSync(DB_DIR)) {
      fs.mkdirSync(DB_DIR, { recursive: true });
    }
    const tempFile = `${DB_FILE}.tmp.${Date.now()}.${Math.random().toString(36).slice(2, 6)}`;
    fs.writeFileSync(tempFile, JSON.stringify(data, null, 2), "utf8");
    fs.renameSync(tempFile, DB_FILE);
  } catch (error) {
    console.error("Database persistence write error:", error);
  }
}

// ── Repository Helpers ──────────────────────────────────────────────────────

export function findUserByEmail(email: string): UserRecord | null {
  const db = getDatabase();
  const normalized = email.trim().toLowerCase();
  return db.users.find((u) => u.email.toLowerCase() === normalized) || null;
}

export function findUserById(id: string): UserRecord | null {
  const db = getDatabase();
  return db.users.find((u) => u.id === id) || null;
}

export function createUser(userData: Omit<UserRecord, "id" | "createdAt">): UserRecord {
  const db = getDatabase();
  const id = `user-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const newUser: UserRecord = {
    ...userData,
    id,
    createdAt: new Date().toISOString(),
  };
  db.users.push(newUser);
  saveDatabase(db);
  return newUser;
}

export function updateUser(id: string, patch: Partial<UserRecord>): UserRecord | null {
  const db = getDatabase();
  const idx = db.users.findIndex((u) => u.id === id);
  if (idx === -1) return null;
  db.users[idx] = { ...db.users[idx], ...patch };
  saveDatabase(db);
  return db.users[idx];
}

export function upsertUserRecord(user: UserRecord): UserRecord {
  const db = getDatabase();
  const idx = db.users.findIndex(
    (u) => u.id === user.id || u.email.toLowerCase() === user.email.toLowerCase()
  );
  if (idx >= 0) {
    db.users[idx] = { ...db.users[idx], ...user };
    saveDatabase(db);
    return db.users[idx];
  }
  db.users.push(user);
  saveDatabase(db);
  return user;
}

export function getSessionsForUser(userId: string): SessionRecord[] {
  const db = getDatabase();
  return db.sessions
    .filter((s) => s.user_id === userId || userId === "all")
    .sort((a, b) => new Date(b.started_at).getTime() - new Date(a.started_at).getTime());
}

export function createSessionRecord(session: Omit<SessionRecord, "id">): SessionRecord {
  const db = getDatabase();
  const id = Date.now();
  const newSession: SessionRecord = {
    ...session,
    id,
  };
  db.sessions.unshift(newSession);

  // Update patient's currentRom if higher
  const user = db.users.find((u) => u.id === session.user_id);
  if (user && session.achieved_angle > (user.currentRom || 0)) {
    user.currentRom = session.achieved_angle;
  }

  saveDatabase(db);
  return newSession;
}

export function getCheckinsForUser(userId: string): CheckinRecord[] {
  const db = getDatabase();
  return db.checkins
    .filter((c) => c.user_id === userId || userId === "all")
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

export function createCheckinRecord(checkin: Omit<CheckinRecord, "id" | "created_at">): CheckinRecord {
  const db = getDatabase();
  const newCheckin: CheckinRecord = {
    ...checkin,
    id: `chk-${Date.now()}`,
    created_at: new Date().toISOString(),
  };
  db.checkins.unshift(newCheckin);
  saveDatabase(db);
  return newCheckin;
}

export function getMessagesBetween(userId1: string, userId2: string): MessageRecord[] {
  const db = getDatabase();
  return db.messages
    .filter(
      (m) =>
        (m.from_user === userId1 && m.to_user === userId2) ||
        (m.from_user === userId2 && m.to_user === userId1)
    )
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
}

export function createMessageRecord(msg: Omit<MessageRecord, "id" | "created_at" | "read">): MessageRecord {
  const db = getDatabase();
  const newMsg: MessageRecord = {
    ...msg,
    id: `msg-${Date.now()}`,
    read: false,
    created_at: new Date().toISOString(),
  };
  db.messages.push(newMsg);
  saveDatabase(db);
  return newMsg;
}

export function markMessagesAsRead(toUserId: string, fromUserId: string): void {
  const db = getDatabase();
  let modified = false;
  db.messages.forEach((m) => {
    if (m.to_user === toUserId && m.from_user === fromUserId && !m.read) {
      m.read = true;
      modified = true;
    }
  });
  if (modified) saveDatabase(db);
}

export function getPatientsList() {
  const db = getDatabase();
  const patients = db.users.filter((u) => u.role === "patient");

  return patients.map((p) => {
    const userSessions = db.sessions
      .filter((s) => s.user_id === p.id)
      .sort((a, b) => new Date(b.started_at).getTime() - new Date(a.started_at).getTime());
    const userCheckins = db.checkins
      .filter((c) => c.user_id === p.id)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    const lastSession = userSessions[0];
    const lastCheckin = userCheckins[0];
    const latestRom = lastSession?.achieved_angle ?? p.currentRom ?? 60;
    const prevRom = userSessions[1]?.achieved_angle;
    const targetRom = p.targetRom || 90;
    const pain = lastCheckin?.pain_score ?? lastSession?.pain_after ?? 3;
    const completedCount = userSessions.filter((s) => s.status === "COMPLETED").length;
    const adherence =
      completedCount >= 4 ? 92 :
      completedCount >= 2 ? 82 :
      completedCount === 1 ? 74 : 58;

    let status: "on-track" | "attention" | "excellent" | "at-risk" = "on-track";
    if (pain >= 7 || adherence < 65) status = "at-risk";
    else if (adherence >= 90 && latestRom >= targetRom * 0.8) status = "excellent";
    else if (latestRom < targetRom * 0.6 || pain >= 5) status = "attention";

    const trend: "up" | "flat" | "down" =
      prevRom !== undefined
        ? latestRom > prevRom ? "up" : latestRom < prevRom ? "down" : "flat"
        : latestRom >= 75 ? "up" : "flat";

    const missedDays = Math.max(0, 7 - Math.min(7, completedCount));
    const totalWeeks = 12;
    const pctTarget = Math.min(100, Math.round((latestRom / targetRom) * 100));

    return {
      id: p.id,
      name: p.name,
      email: p.email,
      phone: p.phone || "+91 98765 43210",
      age: p.dateOfBirth ? Math.max(18, new Date().getFullYear() - new Date(p.dateOfBirth).getFullYear()) : 42,
      gender: p.gender === "Female" || p.gender === "F" ? "F" : "M",
      injury: p.surgeryType || "Total Knee Replacement",
      surgeryDate: p.surgeryDate || "2026-05-01",
      side: p.side || "Right",
      week: p.week || 3,
      totalWeeks,
      rom: latestRom,
      romTarget: targetRom,
      pain,
      adherence,
      missedDays,
      trend,
      status,
      lastSeen: lastSession
        ? new Date(lastSession.started_at).toDateString() === new Date().toDateString()
          ? "Today"
          : new Date(lastSession.started_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })
        : "2d ago",
      lastSession: lastSession
        ? new Date(lastSession.started_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })
        : "No sessions yet",
      sessions: userSessions.length,
      totalSessions: userSessions.length,
      accessCode: p.accessCode || "RX-2026",
      aiSummary: `${p.name} is at Week ${p.week || 3} (${p.surgeryType || "Post-op rehab"}). Latest ROM is ${latestRom}° (${pctTarget}% of ${targetRom}° target) with pain at ${pain}/10.`,
      tags: [p.surgeryType || "Rehab", `${p.side || "Right"} Side`, `W${p.week || 3}`],
    };
  });
}

export function findPatientByAccessCode(code: string) {
  const normalized = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  const patients = getPatientsList();
  return patients.find(
    (p) => (p.accessCode || "").toUpperCase().replace(/[^A-Z0-9]/g, "") === normalized
  ) || null;
}

export function getPrescriptionsForPatient(patientId: string): PrescriptionRecord[] {
  const db = getDatabase();
  if (patientId === "all") return db.prescriptions;
  return db.prescriptions.filter((p) => p.patient_id === patientId);
}

export function createPrescriptionRecord(rx: Omit<PrescriptionRecord, "id" | "created_at">): PrescriptionRecord {
  const db = getDatabase();
  const newRx: PrescriptionRecord = {
    ...rx,
    id: `rx-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    created_at: new Date().toISOString(),
  };
  db.prescriptions.unshift(newRx);
  saveDatabase(db);
  return newRx;
}

export function updatePrescriptionRecord(id: string, patch: Partial<PrescriptionRecord>): PrescriptionRecord | null {
  const db = getDatabase();
  const idx = db.prescriptions.findIndex((p) => p.id === id);
  if (idx === -1) return null;
  db.prescriptions[idx] = { ...db.prescriptions[idx], ...patch };
  saveDatabase(db);
  return db.prescriptions[idx];
}

export function deletePrescriptionRecord(id: string): boolean {
  const db = getDatabase();
  const before = db.prescriptions.length;
  db.prescriptions = db.prescriptions.filter((p) => p.id !== id);
  if (db.prescriptions.length !== before) {
    saveDatabase(db);
    return true;
  }
  return false;
}

export function getAppointmentsList(doctorId?: string, patientId?: string): AppointmentRecord[] {
  const db = getDatabase();
  return db.appointments.filter((a) => {
    if (doctorId && a.doctor_id !== doctorId) return false;
    if (patientId && a.patient_id !== patientId) return false;
    return true;
  });
}

export function createAppointmentRecord(apt: Omit<AppointmentRecord, "id">): AppointmentRecord {
  const db = getDatabase();
  const newApt: AppointmentRecord = {
    ...apt,
    id: `apt-${Date.now()}`,
  };
  db.appointments.unshift(newApt);
  saveDatabase(db);
  return newApt;
}

export function getDoctorsList(city?: string, specialty?: string): DoctorRecord[] {
  const db = getDatabase();
  return db.doctors.filter((d) => {
    if (specialty && specialty !== "All" && d.specialty !== specialty) return false;
    if (city && !d.city.toLowerCase().includes(city.toLowerCase())) return false;
    return true;
  });
}

export function getClinicalNotes(patientId?: string): ClinicalNoteRecord[] {
  const db = getDatabase();
  const list = patientId && patientId !== "all"
    ? db.clinical_notes.filter((n) => n.patient_id === patientId)
    : db.clinical_notes;
  return [...list].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

export function createClinicalNoteRecord(note: Omit<ClinicalNoteRecord, "id" | "created_at">): ClinicalNoteRecord {
  const db = getDatabase();
  const newNote: ClinicalNoteRecord = {
    ...note,
    id: `note-${Date.now()}`,
    created_at: new Date().toISOString(),
  };
  db.clinical_notes.unshift(newNote);
  saveDatabase(db);
  return newNote;
}

export function getReportsList(userId?: string): MedicalReportRecord[] {
  const db = getDatabase();
  const list = userId && userId !== "all"
    ? db.reports.filter((r) => r.user_id === userId)
    : db.reports;
  return [...list].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

export function createReportRecord(report: Omit<MedicalReportRecord, "id" | "created_at">): MedicalReportRecord {
  const db = getDatabase();
  const newReport: MedicalReportRecord = {
    ...report,
    id: `rep-${Date.now()}`,
    created_at: new Date().toISOString(),
  };
  db.reports.unshift(newReport);

  // Sync patient surgery profile & target ROM on report upload
  const patient = db.users.find((u) => u.id === report.user_id);
  if (patient) {
    if (report.surgery_type) patient.surgeryType = report.surgery_type;
    if (report.surgery_date) patient.surgeryDate = report.surgery_date;
    if (report.operated_side) patient.side = report.operated_side;
    if (report.surgeon_name) patient.surgeon = report.surgeon_name;
    if (report.hospital) patient.hospital = report.hospital;
    if (report.current_week) patient.week = report.current_week;
    if (report.allowed_rom?.max) patient.targetRom = report.allowed_rom.max;
  }

  saveDatabase(db);
  return newReport;
}

export function updateReportStatus(id: string, status: MedicalReportRecord["status"]): MedicalReportRecord | null {
  const db = getDatabase();
  const report = db.reports.find((r) => r.id === id);
  if (!report) return null;
  report.status = status;
  saveDatabase(db);
  return report;
}

export function getEmergencyContact(userId: string): EmergencyContactRecord | null {
  const db = getDatabase();
  return db.emergency_contacts.find((c) => c.user_id === userId) || null;
}

export function upsertEmergencyContact(userId: string, name: string, phone: string): EmergencyContactRecord {
  const db = getDatabase();
  const record: EmergencyContactRecord = {
    user_id: userId,
    name: name.trim(),
    phone: phone.trim(),
    updated_at: new Date().toISOString(),
  };
  const idx = db.emergency_contacts.findIndex((c) => c.user_id === userId);
  if (idx >= 0) db.emergency_contacts[idx] = record;
  else db.emergency_contacts.push(record);

  const user = db.users.find((u) => u.id === userId);
  if (user) {
    user.emergencyName = record.name;
    user.emergencyPhone = record.phone;
  }

  saveDatabase(db);
  return record;
}

export function getNotificationsForUser(userId: string): NotificationRecord[] {
  const db = getDatabase();
  return db.notifications
    .filter((n) => n.user_id === userId)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

export function createNotificationRecord(
  notif: Omit<NotificationRecord, "id" | "created_at" | "read">
): NotificationRecord {
  const db = getDatabase();
  const created: NotificationRecord = {
    ...notif,
    id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    read: false,
    created_at: new Date().toISOString(),
  };
  db.notifications.unshift(created);
  if (db.notifications.length > 200) db.notifications = db.notifications.slice(0, 200);
  saveDatabase(db);
  return created;
}

export function markNotificationsRead(userId: string, id?: string): NotificationRecord[] {
  const db = getDatabase();
  let changed = false;
  db.notifications.forEach((n) => {
    if (n.user_id === userId && (!id || n.id === id) && !n.read) {
      n.read = true;
      changed = true;
    }
  });
  if (changed) saveDatabase(db);
  return getNotificationsForUser(userId);
}

