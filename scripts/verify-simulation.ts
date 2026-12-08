// Sanity checks for the synthetic data model. Run: npm run verify:sim
import { earthField, earthFieldMap, generateSignal, rms } from '../src/simulation/magneticSignal.ts';

const a = generateSignal();
const b = generateSignal();

const same = a.raw.every((v, i) => v === b.raw[i]) && a.filtered.every((v, i) => v === b.filtered[i]);
const sameEarth = a.raw.every((_, i) => Math.abs(a.raw[i] - a.interference[i] - a.sensorNoise[i] - a.earth[i]) < 1e-9);
const filteredUsesEarth = a.filtered.every((_, i) => Math.abs(a.filtered[i] - a.residual[i] - a.earth[i]) < 1e-9);

// Closed-form Earth signal along the track, written out independently of the map code.
const bump = (t: number, c: number, w: number) => Math.exp(-(((t - c) / w) ** 2));
const legacy = (t: number) =>
  16 * Math.sin((2 * Math.PI * t) / 24 + 0.4) + 6 * Math.sin((2 * Math.PI * t) / 9.5 + 1.3) +
  52 * bump(t, 10.5, 2.4) - 44 * bump(t, 19.5, 1.8) + 34 * bump(t, 26, 1.5);
const mapMatchesTrack = Array.from(a.t).every((t) => Math.abs(earthFieldMap(t, 0) - earthField(t)) < 1e-9 && Math.abs(earthField(t) - legacy(t)) < 1e-9);
const mapVariesOffTrack = Math.abs(earthFieldMap(10.5, 0) - earthFieldMap(10.5, 8)) > 20;

const rawErr = rms(a.raw.map((v, i) => v - a.earth[i]));
const filtErr = rms(a.filtered.map((v, i) => v - a.earth[i]));

const checks: [string, boolean][] = [
  ['Deterministic across runs (same seed → identical data)', same],
  ['raw = earth + interference + sensorNoise', sameEarth],
  ['filtered = earth + residual (same Earth signal, same interval)', filteredUsesEarth],
  ['Filtered is substantially cleaner than raw', filtErr < rawErr / 4],
  ['Filtered is not perfectly smooth (residual > 0)', filtErr > 0.5],
  ['Survey map along the track equals the Earth signal in the graph', mapMatchesTrack],
  ['Survey map has 2-D structure (anomalies fade off-track)', mapVariesOffTrack],
];

console.log(`samples: ${a.raw.length}, interval: ${a.durationS}s, y-range: ${a.yMin}…${a.yMax} nT`);
console.log(`RMS deviation from Earth field — raw: ${rawErr.toFixed(1)} nT, filtered: ${filtErr.toFixed(1)} nT (illustrative only)`);
let ok = true;
for (const [name, pass] of checks) {
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}`);
  ok &&= pass;
}
process.exit(ok ? 0 : 1);
