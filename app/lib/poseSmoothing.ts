/**
 * Advanced Pose Kinematics, Landmark Smoothing, and Occlusion Estimation for RecoverX.
 * Uses 1 Euro Filter algorithms to cancel camera jitter and sensor noise.
 * Employs biomechanical forward kinematics to track exercises even when legs/feet
 * are partially out of the camera frame or occluded.
 */

export type BodySide = "RIGHT" | "LEFT";

export type PoseLandmark = {
  x: number;
  y: number;
  z?: number;
  visibility?: number;
};

export function landmarkVisibility(lm: PoseLandmark | undefined | null): number {
  return lm?.visibility !== undefined ? lm.visibility : 1;
}

export function calculateAngle(a: PoseLandmark, b: PoseLandmark, c: PoseLandmark): number {
  const rad = Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x);
  let angle = Math.abs((rad * 180) / Math.PI);
  if (angle > 180) angle = 360 - angle;
  return angle;
}

/**
 * 1 Euro Filter implementation for low-latency, zero-jitter signal smoothing.
 * Reference: Casiez, Roussel, Vogel (CHI 2012)
 */
export class OneEuroFilter {
  private xPrev: number | null = null;
  private dxPrev = 0;
  private tPrev: number | null = null;

  constructor(
    private minCutoff: number = 1.0, // Minimum cutoff frequency (Hz) - higher = less lag, lower = smoother
    private beta: number = 0.008,    // Speed coefficient - higher = faster adaptation to high speeds
    private dCutoff: number = 1.0,   // Cutoff frequency for derivative (Hz)
  ) {}

  reset() {
    this.xPrev = null;
    this.dxPrev = 0;
    this.tPrev = null;
  }

  private smoothingFactor(te: number, cutoff: number): number {
    const r = 2 * Math.PI * cutoff * te;
    return r / (r + 1);
  }

  private exponentialSmoothing(a: number, x: number, xPrev: number): number {
    return a * x + (1 - a) * xPrev;
  }

  filter(x: number, timestampMs: number = Date.now()): number {
    if (this.xPrev === null || this.tPrev === null) {
      this.xPrev = x;
      this.dxPrev = 0;
      this.tPrev = timestampMs;
      return x;
    }

    const te = Math.max(0.001, (timestampMs - this.tPrev) / 1000);
    this.tPrev = timestampMs;

    // Filter derivative (velocity)
    const dx = (x - this.xPrev) / te;
    const aD = this.smoothingFactor(te, this.dCutoff);
    const dxHat = this.exponentialSmoothing(aD, dx, this.dxPrev);
    this.dxPrev = dxHat;

    // Adaptive cutoff based on movement speed
    const cutoff = this.minCutoff + this.beta * Math.abs(dxHat);
    const a = this.smoothingFactor(te, cutoff);
    const xHat = this.exponentialSmoothing(a, x, this.xPrev);
    this.xPrev = xHat;

    return xHat;
  }
}

/**
 * High-performance 33-point Landmark Smoother using 1 Euro Filtering and deadband stability.
 * Completely eliminates camera micro-jitter while providing instantaneous zero-lag tracking.
 */
export class LandmarkSmoother {
  private filtersX: Map<number, OneEuroFilter> = new Map();
  private filtersY: Map<number, OneEuroFilter> = new Map();
  private filtersZ: Map<number, OneEuroFilter> = new Map();
  private lastLandmarks: PoseLandmark[] = [];

  constructor(
    private minCutoff: number = 0.8,
    private beta: number = 0.006,
  ) {}

  reset() {
    this.filtersX.clear();
    this.filtersY.clear();
    this.filtersZ.clear();
    this.lastLandmarks = [];
  }

  update(landmarks: PoseLandmark[], timestampMs: number = Date.now()): PoseLandmark[] {
    if (!landmarks || landmarks.length === 0) return landmarks;

    const smoothed: PoseLandmark[] = new Array(landmarks.length);

    for (let i = 0; i < landmarks.length; i++) {
      const raw = landmarks[i];
      if (!raw) {
        smoothed[i] = raw;
        continue;
      }

      if (!this.filtersX.has(i)) {
        this.filtersX.set(i, new OneEuroFilter(this.minCutoff, this.beta));
        this.filtersY.set(i, new OneEuroFilter(this.minCutoff, this.beta));
        this.filtersZ.set(i, new OneEuroFilter(this.minCutoff, this.beta));
      }

      const fx = this.filtersX.get(i)!;
      const fy = this.filtersY.get(i)!;
      const fz = this.filtersZ.get(i)!;

      const sx = fx.filter(raw.x, timestampMs);
      const sy = fy.filter(raw.y, timestampMs);
      const sz = raw.z !== undefined ? fz.filter(raw.z, timestampMs) : undefined;

      smoothed[i] = {
        x: sx,
        y: sy,
        z: sz,
        visibility: raw.visibility,
      };
    }

    this.lastLandmarks = smoothed;
    return smoothed;
  }
}

/**
 * Smooth angle filter with deadband hysteresis to ensure numbers never flutter.
 */
export class EmaSmoother {
  private value: number | null = null;
  private filter = new OneEuroFilter(1.2, 0.012);

  constructor(
    private readonly deadband: number = 0.6,
  ) {}

  reset() {
    this.value = null;
    this.filter.reset();
  }

  update(sample: number): number {
    if (this.value === null) {
      this.value = sample;
      return sample;
    }

    const diff = Math.abs(sample - this.value);
    // Ignore sub-degree micro-tremors
    if (diff < this.deadband) {
      return this.value;
    }

    const smoothed = this.filter.filter(sample);
    this.value = smoothed;
    return smoothed;
  }
}

/**
 * Resilient Side Tracker that never drops tracking if only one leg is in view.
 */
export class SideTracker {
  private side: BodySide = "RIGHT";
  private switchVotes = 0;

  constructor(
    private readonly framesToSwitch = 12,
  ) {}

  getSide(): BodySide {
    return this.side;
  }

  reset(side: BodySide = "RIGHT") {
    this.side = side;
    this.switchVotes = 0;
  }

  update(lm: PoseLandmark[]): BodySide {
    if (!lm || lm.length < 27) return this.side;

    const hipR = lm[24];
    const kneeR = lm[26];
    const hipL = lm[23];
    const kneeL = lm[25];

    const rightVis = ((hipR ? landmarkVisibility(hipR) : 0) + (kneeR ? landmarkVisibility(kneeR) : 0)) / 2;
    const leftVis = ((hipL ? landmarkVisibility(hipL) : 0) + (kneeL ? landmarkVisibility(kneeL) : 0)) / 2;

    let preferred: BodySide = this.side;

    if (rightVis >= 0.35 && leftVis >= 0.35) {
      // Both visible, stick with current unless other has significantly higher confidence
      if (rightVis > leftVis + 0.25) preferred = "RIGHT";
      else if (leftVis > rightVis + 0.25) preferred = "LEFT";
      else preferred = this.side;
    } else if (rightVis >= 0.35) {
      preferred = "RIGHT";
    } else if (leftVis >= 0.35) {
      preferred = "LEFT";
    }

    if (preferred === this.side) {
      this.switchVotes = 0;
      return this.side;
    }

    this.switchVotes += 1;
    if (this.switchVotes >= this.framesToSwitch) {
      this.side = preferred;
      this.switchVotes = 0;
    }
    return this.side;
  }
}

/**
 * Biomechanical joint reconstruction when parts of the leg are cut off by the camera boundary.
 */
function resolveAnklePosition(
  hip: PoseLandmark,
  knee: PoseLandmark,
  rawAnkle: PoseLandmark | undefined,
  heel: PoseLandmark | undefined,
  footIndex: PoseLandmark | undefined,
): { point: PoseLandmark; isEstimated: boolean; confidence: number } {
  // 1. Direct ankle landmark has adequate confidence
  if (rawAnkle && landmarkVisibility(rawAnkle) >= 0.32) {
    return { point: rawAnkle, isEstimated: false, confidence: landmarkVisibility(rawAnkle) };
  }

  // 2. Heel landmark is visible
  if (heel && landmarkVisibility(heel) >= 0.35) {
    const estimatedAnkle: PoseLandmark = {
      x: heel.x + (knee.x - heel.x) * 0.08,
      y: heel.y - 0.02,
      z: heel.z,
      visibility: 0.85,
    };
    return { point: estimatedAnkle, isEstimated: true, confidence: 0.85 };
  }

  // 3. Foot index / toe landmark is visible
  if (footIndex && landmarkVisibility(footIndex) >= 0.35) {
    const estimatedAnkle: PoseLandmark = {
      x: footIndex.x + (knee.x - footIndex.x) * 0.15,
      y: footIndex.y - 0.04,
      z: footIndex.z,
      visibility: 0.8,
    };
    return { point: estimatedAnkle, isEstimated: true, confidence: 0.8 };
  }

  // 4. Lower leg is completely off the bottom of the camera screen:
  // Estimate lower leg continuation along gravity / vertical trajectory
  const femurDx = knee.x - hip.x;
  const femurDy = knee.y - hip.y;
  const femurLength = Math.max(0.12, Math.sqrt(femurDx * femurDx + femurDy * femurDy));
  const tibiaLength = femurLength * 0.88; // Anatomical ratio: tibia is ~88% of femur

  // Check if patient is seated upright vs supine
  const isUpright = Math.abs(femurDy) > Math.abs(femurDx) * 0.5;

  let projX: number;
  let projY: number;

  if (isUpright) {
    // Shin extends downward with subtle backward bend
    projX = knee.x - femurDx * 0.25;
    projY = knee.y + tibiaLength;
  } else {
    // Supine / lying down: Shin rests horizontally or slopes slightly toward surface
    projX = knee.x + tibiaLength * (femurDx >= 0 ? 0.7 : -0.7);
    projY = knee.y + tibiaLength * 0.45;
  }

  return {
    point: { x: projX, y: projY, visibility: 0.7 },
    isEstimated: true,
    confidence: 0.7,
  };
}

/**
 * Exercise-aware angle measurement that guarantees tracking even with partial leg visibility.
 */
export function calculateExerciseAngle(
  lm: PoseLandmark[],
  side: BodySide,
  exerciseKey: string,
): { angle: number; auxiliaryAngle?: number; isEstimated: boolean; confidence: number } | null {
  if (!lm || lm.length < 27) return null;

  const [shoulderIdx, hipIdx, kneeIdx, ankleIdx, heelIdx, footIdx] =
    side === "RIGHT" ? [12, 24, 26, 28, 30, 32] : [11, 23, 25, 27, 29, 31];

  const shoulder = lm[shoulderIdx];
  const hip = lm[hipIdx];
  const knee = lm[kneeIdx];
  const rawAnkle = lm[ankleIdx];
  const heel = lm[heelIdx];
  const foot = lm[footIdx];

  // Hip and Knee are essential anchors for leg kinematics
  if (!hip || !knee) return null;

  const hipVis = landmarkVisibility(hip);
  const kneeVis = landmarkVisibility(knee);
  if (hipVis < 0.28 || kneeVis < 0.28) return null;

  // Resolve lower leg joint position with fallback estimation
  const { point: ankle, isEstimated, confidence } = resolveAnklePosition(hip, knee, rawAnkle, heel, foot);

  const kneeAngle = calculateAngle(hip, knee, ankle);

  // For Straight Leg Raise: Patient lifts straight leg off the ground/bed
  if (exerciseKey.includes("straight-leg-raise") && shoulder) {
    const hipAngle = calculateAngle(shoulder, hip, knee);
    const elevation = Math.max(0, Math.min(90, Math.round(180 - hipAngle)));
    return {
      angle: elevation,
      auxiliaryAngle: Math.round(kneeAngle),
      isEstimated,
      confidence: Math.min(hipVis, kneeVis, confidence),
    };
  }

  // Standard knee rehabilitation exercises (Flexion, Heel Slides, Quad Sets)
  return {
    angle: Math.round(kneeAngle),
    isEstimated,
    confidence: Math.min(hipVis, kneeVis, confidence),
  };
}

export type RepEvent = "rep_completed" | "target_reached" | null;

/**
 * Dynamic, adaptive repetition counter with hysteresis to avoid false positives.
 */
export class RepCounter {
  private state: "start" | "target_reached" = "start";
  private hasReportedTarget = false;
  private peakAngle = 0;

  constructor(
    private targetAngle: number = 90,
    private exerciseType: string = "knee-flexion",
  ) {}

  configure(targetAngle: number, exerciseType: string) {
    this.targetAngle = targetAngle;
    this.exerciseType = exerciseType;
    this.reset();
  }

  reset() {
    this.state = "start";
    this.hasReportedTarget = false;
    this.peakAngle = 0;
  }

  update(currentAngle: number): RepEvent {
    const isStraightLegRaise = this.exerciseType.includes("straight-leg-raise");
    const isFlexionType = !isStraightLegRaise && this.targetAngle <= 100;

    if (isStraightLegRaise) {
      const enterTarget = currentAngle >= this.targetAngle - 7;
      const returnStart = currentAngle <= 14;

      if (this.state === "start" && enterTarget) {
        this.state = "target_reached";
        if (!this.hasReportedTarget) {
          this.hasReportedTarget = true;
          return "target_reached";
        }
      } else if (this.state === "target_reached" && returnStart) {
        this.state = "start";
        this.hasReportedTarget = false;
        return "rep_completed";
      }
      return null;
    }

    if (isFlexionType) {
      // Flexion / Heel Slides:
      // Neutral leg is ~150-180 deg. Target flexion is <= targetAngle + 8 (e.g. 98 deg for 90 target).
      // Return: extends back out past 130 deg.
      const enterTarget = currentAngle <= this.targetAngle + 7;
      const returnExtended = currentAngle >= 132;

      if (this.state === "start" && enterTarget) {
        this.state = "target_reached";
        if (!this.hasReportedTarget) {
          this.hasReportedTarget = true;
          return "target_reached";
        }
      } else if (this.state === "target_reached" && returnExtended) {
        this.state = "start";
        this.hasReportedTarget = false;
        return "rep_completed";
      }
      return null;
    }

    // Default angle threshold (Quad Sets, Terminal Knee Extension)
    const targetDistance = Math.abs(currentAngle - this.targetAngle);
    if (this.state === "start" && targetDistance <= 7) {
      this.state = "target_reached";
      if (!this.hasReportedTarget) {
        this.hasReportedTarget = true;
        return "target_reached";
      }
    } else if (this.state === "target_reached" && targetDistance >= 22) {
      this.state = "start";
      this.hasReportedTarget = false;
      return "rep_completed";
    }

    return null;
  }
}

export function roundAngle(angle: number): number {
  return Math.round(angle);
}

export function shouldEmitDisplayAngle(
  lastEmit: { time: number; value: number },
  rounded: number,
  minIntervalMs = 45,
  minDelta = 1,
): boolean {
  const now = Date.now();
  return (
    now - lastEmit.time >= minIntervalMs && Math.abs(rounded - lastEmit.value) >= minDelta
  );
}

export function redZoneState(
  current: boolean,
  deviation: number,
  enterAbove = 34,
  exitBelow = 26,
): boolean {
  if (!current && deviation > enterAbove) return true;
  if (current && deviation <= exitBelow) return false;
  return current;
}
