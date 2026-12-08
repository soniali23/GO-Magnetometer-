/**
 * Synthetic magnetometer data for the raw-vs-filtered visualization.
 *
 * Everything here is ILLUSTRATIVE. No General Orbit measurements are used, and
 * the "filter" is not General Orbit's proprietary machine-learning algorithm.
 *
 * Model (all values are deviations from a steady background field, in nT):
 *
 *   rawMeasurement(t)      = earthField(t) + platformInterference(t) + sensorNoise(t)
 *   filteredMeasurement(t) = earthField(t) + residualNoise(t)
 *
 * - earthField(t): what a sensor moving over the ground would see — slow
 *   variations from crustal magnetic anomalies (tens of nT). It is identical
 *   in both states; filtering never changes Earth's field.
 * - platformInterference(t): fields from the vehicle's own hardware — motor
 *   harmonics, a switching load (e.g. an actuator or heater cycling), and a
 *   slow current-dependent drift that overlaps the anomaly band (which is why
 *   a simple low-pass filter is not enough in practice).
 * - sensorNoise(t): white Gaussian noise, seeded so every page load is identical.
 * - residualNoise(t): what remains after interference suppression — a small
 *   fraction of the interference plus reduced broadband noise. The recovered
 *   trace is cleaner but deliberately not perfect.
 */

export interface SignalOptions {
  /** Length of the simulated interval, seconds. */
  durationS?: number;
  /** Samples per second. */
  sampleRateHz?: number;
  /** PRNG seed — the same seed always produces the same data. */
  seed?: number;
}

export interface MagneticSignal {
  /** Sample times, seconds. */
  t: Float64Array;
  earth: Float64Array;
  interference: Float64Array;
  sensorNoise: Float64Array;
  residual: Float64Array;
  raw: Float64Array;
  filtered: Float64Array;
  /** Shared y-range covering both traces (nT), padded. */
  yMin: number;
  yMax: number;
  durationS: number;
}

/** Fraction of platform interference left after suppression (illustrative). */
export const RESIDUAL_INTERFERENCE_FRACTION = 0.08;
/** Fraction of broadband sensor noise left after processing (illustrative). */
export const RESIDUAL_NOISE_FRACTION = 0.35;
/** Standard deviation of simulated sensor noise, nT. */
export const SENSOR_NOISE_SIGMA_NT = 5;

const TAU = Math.PI * 2;

/** Mulberry32 — tiny deterministic PRNG. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Standard normal samples via Box–Muller, driven by a seeded PRNG. */
function gaussian(rand: () => number): () => number {
  let spare: number | null = null;
  return () => {
    if (spare !== null) {
      const s = spare;
      spare = null;
      return s;
    }
    let u = 0;
    while (u === 0) u = rand();
    const v = rand();
    const r = Math.sqrt(-2 * Math.log(u));
    spare = r * Math.sin(TAU * v);
    return r * Math.cos(TAU * v);
  };
}

/**
 * Localized crustal anomalies crossed by the track.
 *  center:  time (s) at which the sensor passes over the anomaly's peak
 *  amp:     peak value, nT (positive = stronger field, negative = weaker)
 *  width:   along-track half-width, s
 *  aspect:  cross-track width ÷ along-track width (anomalies are elongated)
 */
export const ANOMALIES = [
  { center: 10.5, amp: 52, width: 2.4, aspect: 1.6 },
  { center: 19.5, amp: -44, width: 1.8, aspect: 1.9 },
  { center: 26, amp: 34, width: 1.5, aspect: 1.5 },
] as const;

/** Broad regional trend, a function of along-track position only. Units: nT. */
function regionalField(u: number): number {
  return 16 * Math.sin((TAU * u) / 24 + 0.4) + 6 * Math.sin((TAU * u) / 9.5 + 1.3);
}

/**
 * Simulated magnetic anomaly MAP — the kind of map built from earlier surveys.
 * Coordinates are expressed in "track seconds": `u` is the along-track position
 * (the time at which the sensor would pass that point) and `v` is the
 * cross-track offset, in the same units. Units of the result: nT.
 *
 * By construction, `earthFieldMap(t, 0) === earthField(t)`: the Earth signal in
 * the graph is exactly what the map predicts along the sensor's track.
 */
export function earthFieldMap(u: number, v: number): number {
  let f = regionalField(u);
  for (const a of ANOMALIES) {
    const du = (u - a.center) / a.width;
    const dv = v / (a.width * a.aspect);
    f += a.amp * Math.exp(-(du * du) - dv * dv);
  }
  return f;
}

/**
 * Earth-field variation seen along a straight track: two broad regional
 * trends plus three localized crustal anomalies. Units: nT.
 */
export function earthField(t: number): number {
  return earthFieldMap(t, 0);
}

/**
 * Platform-generated interference. Units: nT.
 * Motor harmonics + a switching load + slow current-dependent drift.
 */
export function platformInterference(t: number): number {
  const motor = 26 * Math.sin(TAU * 1.35 * t) + 11 * Math.sin(TAU * 3.9 * t + 0.7);
  // Switching load: smoothed square wave (on ~40% of a 6.5 s cycle).
  const switching = 38 * (0.5 + 0.5 * Math.tanh(8 * (Math.sin((TAU * t) / 6.5) - 0.3))) - 15;
  // Slow drift from changing current draw — same frequency band as the anomalies.
  const drift = 14 * Math.sin((TAU * t) / 13 + 2.1);
  return motor + switching + drift;
}

export function generateSignal(options: SignalOptions = {}): MagneticSignal {
  const durationS = options.durationS ?? 30;
  const sampleRateHz = options.sampleRateHz ?? 20;
  const seed = options.seed ?? 20261207;

  const n = Math.round(durationS * sampleRateHz) + 1;
  const randn = gaussian(mulberry32(seed));

  const t = new Float64Array(n);
  const earth = new Float64Array(n);
  const interference = new Float64Array(n);
  const sensorNoise = new Float64Array(n);
  const residual = new Float64Array(n);
  const raw = new Float64Array(n);
  const filtered = new Float64Array(n);

  let yMin = Infinity;
  let yMax = -Infinity;

  for (let i = 0; i < n; i++) {
    const ti = i / sampleRateHz;
    t[i] = ti;
    earth[i] = earthField(ti);
    interference[i] = platformInterference(ti);
    sensorNoise[i] = SENSOR_NOISE_SIGMA_NT * randn();
    residual[i] =
      RESIDUAL_INTERFERENCE_FRACTION * interference[i] + RESIDUAL_NOISE_FRACTION * sensorNoise[i];

    raw[i] = earth[i] + interference[i] + sensorNoise[i];
    filtered[i] = earth[i] + residual[i];

    yMin = Math.min(yMin, raw[i], filtered[i]);
    yMax = Math.max(yMax, raw[i], filtered[i]);
  }

  const pad = (yMax - yMin) * 0.08;
  return {
    t,
    earth,
    interference,
    sensorNoise,
    residual,
    raw,
    filtered,
    yMin: Math.floor((yMin - pad) / 20) * 20,
    yMax: Math.ceil((yMax + pad) / 20) * 20,
    durationS,
  };
}

/** Root-mean-square of a series — used only for internal sanity checks. */
export function rms(values: ArrayLike<number>): number {
  let s = 0;
  for (let i = 0; i < values.length; i++) s += values[i] * values[i];
  return Math.sqrt(s / values.length);
}
