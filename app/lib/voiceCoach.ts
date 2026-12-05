/**
 * Clinical Voice Coaching Engine for RecoverX
 * Uses Sarvam AI Bulbul TTS (/api/tts) for crisp, natural clinical voice output
 * when SARVAM_API_KEY is configured, and gracefully falls back to Web Speech API.
 */

export type CoachPhase =
  | "intro"
  | "approaching_target"
  | "target_reached"
  | "rep_completed"
  | "smooth_return"
  | "holding"
  | "form_correction"
  | "safety";

export type SpeechUtteranceEvent = {
  text: string;
  type: "encouragement" | "correction" | "danger";
  phase: CoachPhase;
  timestamp: number;
  provider?: "sarvam" | "webspeech";
};

const INTRO_PHRASES: Record<string, string[]> = {
  "knee-flexion": [
    "Starting Knee Flexion. Target angle is {target} degrees. Move smoothly when ready.",
    "Ready for Knee Flexion. Aiming for {target} degrees. Remember to breathe and keep your movements steady.",
    "Let's begin your knee flexion set. We are targeting {target} degrees today. Take your time.",
  ],
  "heel-slides": [
    "Starting Heel Slides. Slide your heel gently toward your hips to {target} degrees.",
    "Heel Slides session active. Smooth glide back toward {target} degrees when you are ready.",
    "Beginning Heel Slides. Target is {target} degrees. Keep your foot in light contact with the surface.",
  ],
  "straight-leg-raise": [
    "Starting Straight Leg Raise. Lock your knee and gently lift to {target} degrees elevation.",
    "Ready for Straight Leg Raise. Keep your quadriceps engaged and lift toward {target} degrees.",
  ],
  default: [
    "Starting {name}. Target angle is {target} degrees. Begin whenever you are ready.",
    "Ready to begin {name}. We will guide each repetition toward {target} degrees.",
  ],
};

const APPROACHING_PHRASES = [
  "Almost there, keep easing into the bend.",
  "Looking good, just a few more degrees to the target.",
  "Very close to your goal, hold that control.",
  "Smooth movement, gently reach for the target.",
  "Great trajectory, maintain that steady pace.",
  "Ease into it, you're right at the threshold.",
];

const TARGET_REACHED_PHRASES = [
  "Target reached! Hold it right there.",
  "Right on the mark. Hold and breathe.",
  "Excellent depth! Keep holding for a moment.",
  "Perfect target angle achieved. Great control.",
  "Target locked in! Hold steady.",
  "Spot on! Hold steady for two seconds.",
  "Superb range of motion right here. Hold it.",
];

const HOLDING_PHRASES = [
  "Solid hold. Keep breathing comfortably.",
  "Great stability in the joint.",
  "Feel those stabilizer muscles working.",
  "Hold steady, perfect form.",
];

const REP_COMPLETED_PHRASES = [
  "Rep {rep} complete, smooth return.",
  "Rep {rep} counted, great control.",
  "Rep {rep} finished, looking strong.",
  "Rep {rep} down, excellent technique.",
  "Rep {rep} complete, keep that rhythm.",
  "Rep {rep} complete, form looks clean.",
];

const HALFWAY_PHRASES = [
  "Halfway there! {rep} reps down, form is rock solid.",
  "Halfway through the set! You're making great progress.",
  "50 percent complete, maintaining fantastic consistency.",
];

const SET_COMPLETE_PHRASES = [
  "Set complete! All {target} reps finished. Outstanding recovery work!",
  "Full set completed with clinical accuracy! Fantastic effort today.",
  "All reps finished! Excellent mobility work on that joint.",
];

const CORRECTION_PHRASES = [
  "Try to relax your shoulders and keep breathing evenly.",
  "Focus on a slow, controlled return without rushing.",
  "Keep your hips level as you bend.",
  "Maintain a gentle tempo — consistency matters more than speed.",
  "Smooth and steady motion gives the best recovery results.",
];

const SAFETY_PHRASES = [
  "Caution: ease back gently. Never force through acute pain.",
  "Pause for a moment and ease tension. Let's keep it safe.",
  "Slow down and reduce the range slightly if you feel sharp discomfort.",
];

export class VoiceCoach {
  private lastSpokenTime = 0;
  private lastSpokenPhase: CoachPhase | null = null;
  private lastSpokenText = "";
  private spokenHistory = new Set<string>();
  private minIntervalMs = 6000;
  private isSpeaking = false;
  private activeAudio: HTMLAudioElement | null = null;
  private activeAbort: AbortController | null = null;
  private sarvamAvailable: boolean | null = null;
  private audioCache = new Map<string, string>(); // text -> data URL
  private languageCode = "en-IN";

  constructor(
    private exerciseKey: string,
    private exerciseName: string,
    private targetAngle: number,
    private targetReps: number,
  ) {
    this.probeSarvam();
  }

  private async probeSarvam() {
    if (typeof window === "undefined") return;
    try {
      const res = await fetch("/api/tts", { method: "GET" });
      if (res.ok) {
        const data = await res.json();
        this.sarvamAvailable = Boolean(data.configured);
      }
    } catch {
      this.sarvamAvailable = false;
    }
  }

  configure(key: string, name: string, targetAngle: number, targetReps: number) {
    this.exerciseKey = key;
    this.exerciseName = name;
    this.targetAngle = targetAngle;
    this.targetReps = targetReps;
    this.reset();
  }

  setLanguage(lang: "en-IN" | "hi-IN") {
    this.languageCode = lang;
  }

  reset() {
    this.cancel();
    this.lastSpokenTime = 0;
    this.lastSpokenPhase = null;
    this.lastSpokenText = "";
    this.spokenHistory.clear();
  }

  private pickRandomUnused(pool: string[]): string {
    const available = pool.filter((p) => !this.spokenHistory.has(p));
    const choices = available.length > 0 ? available : pool;
    const selected = choices[Math.floor(Math.random() * choices.length)];
    this.spokenHistory.add(selected);
    if (this.spokenHistory.size > 25) {
      this.spokenHistory.clear();
      this.spokenHistory.add(selected);
    }
    return selected;
  }

  public shouldSpeakGuidance(_currentAngle: number, currentPhase: CoachPhase): boolean {
    const now = Date.now();
    if (currentPhase === "safety") return true;

    if (currentPhase === "rep_completed" || currentPhase === "target_reached") {
      return now - this.lastSpokenTime >= 1800;
    }

    if (now - this.lastSpokenTime < this.minIntervalMs) {
      return false;
    }

    if (this.isSpeaking) return false;

    if (this.lastSpokenPhase === currentPhase && now - this.lastSpokenTime < 10000) {
      return false;
    }

    return true;
  }

  public generatePhrase(
    phase: CoachPhase,
    params: { currentAngle?: number; rep?: number } = {},
  ): { text: string; type: "encouragement" | "correction" | "danger" } {
    let raw = "";
    let type: "encouragement" | "correction" | "danger" = "encouragement";

    switch (phase) {
      case "intro": {
        const pool = INTRO_PHRASES[this.exerciseKey] || INTRO_PHRASES.default;
        raw = this.pickRandomUnused(pool);
        break;
      }
      case "approaching_target":
        raw = this.pickRandomUnused(APPROACHING_PHRASES);
        break;
      case "target_reached":
        raw = this.pickRandomUnused(TARGET_REACHED_PHRASES);
        break;
      case "holding":
        raw = this.pickRandomUnused(HOLDING_PHRASES);
        break;
      case "rep_completed": {
        const rep = params.rep ?? 1;
        if (rep >= this.targetReps) {
          raw = this.pickRandomUnused(SET_COMPLETE_PHRASES);
        } else if (rep === Math.floor(this.targetReps / 2)) {
          raw = this.pickRandomUnused(HALFWAY_PHRASES);
        } else {
          raw = this.pickRandomUnused(REP_COMPLETED_PHRASES);
        }
        break;
      }
      case "smooth_return":
        raw = "Slow, controlled return back to start position.";
        break;
      case "form_correction":
        raw = this.pickRandomUnused(CORRECTION_PHRASES);
        type = "correction";
        break;
      case "safety":
        raw = this.pickRandomUnused(SAFETY_PHRASES);
        type = "danger";
        break;
    }

    const text = raw
      .replace(/{target}/g, String(phase === "rep_completed" && (params.rep ?? 0) >= this.targetReps ? this.targetReps : this.targetAngle))
      .replace(/{rep}/g, String(params.rep ?? 1))
      .replace(/{name}/g, this.exerciseName);

    return { text, type };
  }

  public speak(
    phase: CoachPhase,
    params: { currentAngle?: number; rep?: number } = {},
    onEvent?: (event: SpeechUtteranceEvent) => void,
  ): boolean {
    if (typeof window === "undefined") return false;

    if (phase === "safety") {
      this.cancel();
    } else if (this.isSpeaking) {
      return false;
    }

    if (!this.shouldSpeakGuidance(params.currentAngle ?? 0, phase)) {
      return false;
    }

    const { text, type } = this.generatePhrase(phase, params);
    if (!text || text === this.lastSpokenText) return false;

    this.lastSpokenTime = Date.now();
    this.lastSpokenPhase = phase;
    this.lastSpokenText = text;
    this.isSpeaking = true;

    // Try Sarvam AI TTS first when configured or not yet ruled out
    if (this.sarvamAvailable !== false) {
      this.playSarvam(text)
        .then((played) => {
          if (played) {
            onEvent?.({
              text,
              type,
              phase,
              timestamp: Date.now(),
              provider: "sarvam",
            });
          } else {
            this.playWebSpeech(text, type, phase, onEvent);
          }
        })
        .catch(() => {
          this.playWebSpeech(text, type, phase, onEvent);
        });
      return true;
    }

    return this.playWebSpeech(text, type, phase, onEvent);
  }

  private async playSarvam(text: string): Promise<boolean> {
    try {
      const cacheKey = `${this.languageCode}:${text}`;
      let dataUrl = this.audioCache.get(cacheKey);

      if (!dataUrl) {
        this.activeAbort?.abort();
        const controller = new AbortController();
        this.activeAbort = controller;

        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text,
            language_code: this.languageCode,
            pace: 1.0,
          }),
          signal: controller.signal,
        });

        if (!res.ok) {
          return false;
        }

        const data = await res.json();
        if (!data.success || !data.audioBase64) {
          if (data.reason === "SARVAM_API_KEY not configured") {
            this.sarvamAvailable = false;
          }
          return false;
        }
        this.sarvamAvailable = true;
        dataUrl = `data:${data.mimeType || "audio/wav"};base64,${data.audioBase64}`;
        this.audioCache.set(cacheKey, dataUrl);
      }

      const audio = new Audio(dataUrl);
      this.activeAudio = audio;
      audio.onended = () => {
        this.isSpeaking = false;
        this.activeAudio = null;
      };
      audio.onerror = () => {
        this.isSpeaking = false;
        this.activeAudio = null;
      };
      await audio.play();
      return true;
    } catch {
      return false;
    }
  }

  private playWebSpeech(
    text: string,
    type: "encouragement" | "correction" | "danger",
    phase: CoachPhase,
    onEvent?: (event: SpeechUtteranceEvent) => void,
  ): boolean {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      this.isSpeaking = false;
      return false;
    }

    try {
      const synth = window.speechSynthesis;
      const utterance = new SpeechSynthesisUtterance(text);

      const voices = synth.getVoices();
      if (voices && voices.length > 0) {
        const preferred = [
          "Samantha", "Ava", "Daniel", "Victoria", "Alex",
          "Google US English", "Google UK English Female",
          "Microsoft Jenny Online", "Microsoft Aria Online", "Microsoft Guy Online",
          "Natural", "Enhanced",
        ];
        let chosen: SpeechSynthesisVoice | null = null;
        for (const name of preferred) {
          chosen = voices.find((v) => v.name.includes(name)) || null;
          if (chosen) break;
        }
        if (!chosen) {
          chosen = voices.find((v) => v.lang.startsWith("en") && !v.name.toLowerCase().includes("whisper")) || null;
        }
        if (chosen) utterance.voice = chosen;
      }

      utterance.rate = 0.98;
      utterance.pitch = 1.02;
      utterance.volume = 1.0;

      utterance.onstart = () => {
        this.isSpeaking = true;
      };
      utterance.onend = () => {
        this.isSpeaking = false;
      };
      utterance.onerror = () => {
        this.isSpeaking = false;
      };

      synth.speak(utterance);
      onEvent?.({
        text,
        type,
        phase,
        timestamp: Date.now(),
        provider: "webspeech",
      });
      return true;
    } catch {
      this.isSpeaking = false;
      return false;
    }
  }

  public cancel() {
    this.activeAbort?.abort();
    this.activeAbort = null;
    if (this.activeAudio) {
      this.activeAudio.pause();
      this.activeAudio = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    this.isSpeaking = false;
  }
}
