import { forwardRef, useId, useImperativeHandle, useMemo, useRef } from 'react';

/**
 * Scientific illustration: a magnetometer sitting in Earth's (locally uniform)
 * magnetic field, with a nearby electronics/motor package that produces its own
 * dipole-like interference field.
 *
 * Rendered as an isometric SVG wireframe rather than WebGL: it matches the
 * red/white line-art style used on generalorbit.com, needs no GPU fallback,
 * and keeps the embed bundle small.
 *
 * Conventions (conceptual, not literal sensor imagery):
 *  - Earth's field lines are parallel and evenly spaced: over a few metres the
 *    geomagnetic field is effectively uniform. They pass *through* the sensor;
 *    they do not originate from it. There is no ground plane in this view, so
 *    the on-screen direction is schematic.
 *  - The interference source draws closed dipole-shaped loops (amber, dashed):
 *    these do originate from the source, as real platform fields do.
 *  - The arrow on the sensor is the *measured* field vector. In the raw state it
 *    wobbles because the measurement includes interference; when filtering is
 *    applied it settles along Earth's field direction. The physical fields are
 *    unchanged — only the processed measurement changes.
 */

export interface SceneHandle {
  /**
   * @param deviationNt   measured minus Earth field at the playhead (nT)
   * @param earthNt       Earth-field variation at the playhead (nT)
   */
  draw(deviationNt: number, earthNt: number): void;
}

interface Props {
  filtered: boolean;
}

const VB_W = 600;
const VB_H = 460;

// Earth-field direction on screen (degrees, negative = up-right).
const FIELD_ANGLE_DEG = -18;
const FIELD_SPACING = 36;

// Isometric projection helpers.
const COS30 = Math.cos(Math.PI / 6);
const iso = (ox: number, oy: number, x: number, y: number, z: number): [number, number] => [
  ox + (x - y) * COS30,
  oy + (x + y) * 0.5 - z,
];
const pts = (list: [number, number][]) => list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

interface BoxFaces {
  top: string;
  left: string;
  right: string;
}

function isoBox(ox: number, oy: number, a: number, b: number, h: number, z0 = 0): BoxFaces {
  const A = a / 2;
  const B = b / 2;
  const p = (x: number, y: number, z: number) => iso(ox, oy, x, y, z);
  return {
    top: pts([p(-A, -B, z0 + h), p(A, -B, z0 + h), p(A, B, z0 + h), p(-A, B, z0 + h)]),
    left: pts([p(-A, B, z0), p(A, B, z0), p(A, B, z0 + h), p(-A, B, z0 + h)]),
    right: pts([p(A, -B, z0), p(A, B, z0), p(A, B, z0 + h), p(A, -B, z0 + h)]),
  };
}

// Layout (viewBox units)
const SENSOR = { x: 392, y: 262 }; // base centre
const SENSOR_DIMS = { a: 58, b: 58, h: 30 };
const SENSOR_TOP: [number, number] = [SENSOR.x, SENSOR.y - SENSOR_DIMS.h];
const SOURCE = { x: 148, y: 352 };
const SOURCE_CENTER: [number, number] = [SOURCE.x, SOURCE.y - 18];

const VECTOR_BASE_LEN = 96;

function buildEarthFieldLines() {
  const ang = (FIELD_ANGLE_DEG * Math.PI) / 180;
  const ux = Math.cos(ang);
  const uy = Math.sin(ang);
  const nx = -uy;
  const ny = ux;
  const cx = VB_W / 2;
  const cy = VB_H / 2;
  const reach = 520;
  const lines: { d: string; arrows: string[] }[] = [];
  for (let k = -9; k <= 9; k++) {
    const px = cx + nx * k * FIELD_SPACING;
    const py = cy + ny * k * FIELD_SPACING;
    const x1 = px - ux * reach;
    const y1 = py - uy * reach;
    const x2 = px + ux * reach;
    const y2 = py + uy * reach;
    const arrows: string[] = [];
    // Chevrons every 150 units, staggered per line, pointing along the field.
    for (let s = -450 + ((k * 53) % 150); s < 450; s += 150) {
      const ax = px + ux * s;
      const ay = py + uy * s;
      if (ax < 10 || ax > VB_W - 10 || ay < 10 || ay > VB_H - 10) continue;
      const back = 6;
      const wing = 3.5;
      const bx = ax - ux * back;
      const by = ay - uy * back;
      arrows.push(
        `M${(bx + nx * wing).toFixed(1)},${(by + ny * wing).toFixed(1)} L${ax.toFixed(1)},${ay.toFixed(
          1,
        )} L${(bx - nx * wing).toFixed(1)},${(by - ny * wing).toFixed(1)}`,
      );
    }
    lines.push({ d: `M${x1.toFixed(1)},${y1.toFixed(1)} L${x2.toFixed(1)},${y2.toFixed(1)}`, arrows });
  }
  return lines;
}

/** Dipole field lines r = L·sin²θ, rotated so a lobe reaches toward the sensor. */
function buildDipoleLines() {
  const [cx, cy] = SOURCE_CENTER;
  const toSensor = Math.atan2(SENSOR_TOP[1] - cy, SENSOR_TOP[0] - cx);
  const perp = { x: Math.cos(toSensor), y: Math.sin(toSensor) }; // lobe direction
  const axis = { x: -perp.y, y: perp.x }; // dipole axis
  const shells = [58, 100, 158, 232, 300];
  const paths: string[] = [];
  for (const L of shells) {
    for (const side of [1, -1]) {
      let d = '';
      for (let i = 0; i <= 64; i++) {
        const th = (Math.PI * i) / 64;
        const r = L * Math.sin(th) ** 2;
        const u = r * Math.sin(th) * side; // along lobe direction
        const v = r * Math.cos(th); // along axis
        const x = cx + perp.x * u + axis.x * v;
        const y = cy + perp.y * u + axis.y * v;
        d += `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      }
      paths.push(d);
    }
  }
  return { paths, toSensorDeg: (toSensor * 180) / Math.PI };
}

function arcPath(cx: number, cy: number, r: number, fromDeg: number, toDeg: number) {
  const a0 = (fromDeg * Math.PI) / 180;
  const a1 = (toDeg * Math.PI) / 180;
  const x0 = cx + r * Math.cos(a0);
  const y0 = cy + r * Math.sin(a0);
  const x1 = cx + r * Math.cos(a1);
  const y1 = cy + r * Math.sin(a1);
  return `M${x0.toFixed(1)},${y0.toFixed(1)} A${r},${r} 0 0 1 ${x1.toFixed(1)},${y1.toFixed(1)}`;
}

const pct = (v: number, total: number) => `${((v / total) * 100).toFixed(2)}%`;

export const MagnetometerScene = forwardRef<SceneHandle, Props>(function MagnetometerScene(
  { filtered },
  ref,
) {
  const uid = 'gom' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const vectorLine = useRef<SVGLineElement>(null);
  const vectorHead = useRef<SVGPolygonElement>(null);

  const geometry = useMemo(() => {
    const field = buildEarthFieldLines();
    const dipole = buildDipoleLines();
    const sensorBase = isoBox(SENSOR.x, SENSOR.y + 6, 80, 80, 5);
    const sensorBody = isoBox(SENSOR.x, SENSOR.y, SENSOR_DIMS.a, SENSOR_DIMS.b, SENSOR_DIMS.h);
    const sourceBoard = isoBox(SOURCE.x, SOURCE.y, 104, 76, 7);
    const sourceChipA = isoBox(SOURCE.x - 14, SOURCE.y + 8, 26, 22, 5, 7);
    const sourceChipB = isoBox(SOURCE.x + 22, SOURCE.y - 20, 18, 14, 4, 7);
    return { field, dipole, sensorBase, sensorBody, sourceBoard, sourceChipA, sourceChipB };
  }, []);

  // Motor (cylinder) on the electronics board
  const motor = useMemo(() => {
    const [mx, my] = iso(SOURCE.x, SOURCE.y, 26, 18, 7);
    const rx = 15;
    const ry = 8.5;
    const h = 20;
    return { mx, my, rx, ry, h };
  }, []);

  // Sensor top-face detail: three-axis triad
  const triad = useMemo(() => {
    const [ox, oy] = [SENSOR.x, SENSOR.y];
    const z = SENSOR_DIMS.h;
    const c = iso(ox, oy, 0, 0, z);
    const xA = iso(ox, oy, 18, 0, z);
    const yA = iso(ox, oy, 0, -18, z);
    return { c, xA, yA };
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      draw(deviationNt: number, earthNt: number) {
        const base = (FIELD_ANGLE_DEG * Math.PI) / 180;
        const angle = base + ((Math.max(-80, Math.min(80, deviationNt)) * 0.3) * Math.PI) / 180;
        const len = VECTOR_BASE_LEN + deviationNt * 0.32 + earthNt * 0.12;
        const [x0, y0] = SENSOR_TOP;
        const x1 = x0 + Math.cos(angle) * len;
        const y1 = y0 + Math.sin(angle) * len;
        const hx = Math.cos(angle);
        const hy = Math.sin(angle);
        const headLen = 11;
        const headW = 5.5;
        const bx = x1 - hx * headLen;
        const by = y1 - hy * headLen;
        vectorLine.current?.setAttribute('x1', x0.toFixed(2));
        vectorLine.current?.setAttribute('y1', y0.toFixed(2));
        vectorLine.current?.setAttribute('x2', bx.toFixed(2));
        vectorLine.current?.setAttribute('y2', by.toFixed(2));
        vectorHead.current?.setAttribute(
          'points',
          `${x1.toFixed(2)},${y1.toFixed(2)} ${(bx - hy * headW).toFixed(2)},${(by + hx * headW).toFixed(
            2,
          )} ${(bx + hy * headW).toFixed(2)},${(by - hx * headW).toFixed(2)}`,
        );
      },
    }),
    [],
  );

  const { field, dipole } = geometry;
  const [scx, scy] = SOURCE_CENTER;
  const refAngle = (FIELD_ANGLE_DEG * Math.PI) / 180;

  return (
    <div className="gom-scene">
      <div className="gom-scene-stage">
        <svg
          className="gom-scene-svg"
          viewBox={`0 0 ${VB_W} ${VB_H}`}
          role="img"
          aria-labelledby={`${uid}-scene-title ${uid}-scene-desc`}
          focusable="false"
        >
          <title id={`${uid}-scene-title`}>Conceptual illustration of a magnetometer measuring Earth's magnetic field</title>
          <desc id={`${uid}-scene-desc`}>
            Parallel lines represent Earth's locally uniform magnetic field passing through a small sensor. A nearby
            electronics package with a motor emits its own interference field, drawn as dashed loops.{' '}
            {filtered
              ? 'Filtering is applied: the interference is still physically present, but it has been removed from the measurement, so the measured field arrow lines up with Earth’s field.'
              : 'The measured field arrow on the sensor wobbles because the interference is mixed into the measurement.'}
          </desc>
          <defs>
            <clipPath id={`${uid}-scene-clip`}>
              <rect x="0" y="0" width={VB_W} height={VB_H} />
            </clipPath>
            <linearGradient id={`${uid}-sensor-top`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#323a43" />
              <stop offset="1" stopColor="#252c33" />
            </linearGradient>
            <linearGradient id={`${uid}-sensor-left`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#1f262d" />
              <stop offset="1" stopColor="#181e24" />
            </linearGradient>
            <linearGradient id={`${uid}-sensor-right`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#171c22" />
              <stop offset="1" stopColor="#12171c" />
            </linearGradient>
            <radialGradient id={`${uid}-sensor-glow`} cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="#eef1f2" stopOpacity="0.07" />
              <stop offset="1" stopColor="#eef1f2" stopOpacity="0" />
            </radialGradient>
          </defs>

          <g clipPath={`url(#${uid}-scene-clip)`}>
            {/* Earth's magnetic field: uniform, parallel, always visible */}
            <g aria-hidden="true">
              {field.map((l, i) => (
                <g key={i}>
                  <path className="gom-field-line" d={l.d} />
                  {l.arrows.map((a, j) => (
                    <path key={j} className="gom-field-arrow" d={a} />
                  ))}
                </g>
              ))}
            </g>

            {/* Interference field + pulses (dimmed, not removed, when filtered) */}
            <g className="gom-interference" aria-hidden="true">
              {dipole.paths.map((d, i) => (
                <path key={i} className="gom-dipole-line" d={d} />
              ))}
              <g style={{ transformOrigin: `${scx}px ${scy}px` }}>
                {[0, 1, 2].map((i) => (
                  <path
                    key={i}
                    className="gom-pulse"
                    style={{ transformOrigin: `${scx}px ${scy}px` }}
                    d={arcPath(scx, scy, 270, dipole.toSensorDeg - 20, dipole.toSensorDeg + 20)}
                  />
                ))}
              </g>
            </g>

            {/* Soft light pool under the sensor for depth */}
            <ellipse cx={SENSOR.x} cy={SENSOR.y + 18} rx="92" ry="46" fill={`url(#${uid}-sensor-glow)`} />

            {/* Interference source: electronics board + motor */}
            <g aria-hidden="true">
              <polygon points={geometry.sourceBoard.left} fill="#1a1f24" stroke="#c17d2c" strokeOpacity="0.85" strokeWidth="1" />
              <polygon points={geometry.sourceBoard.right} fill="#14191e" stroke="#c17d2c" strokeOpacity="0.85" strokeWidth="1" />
              <polygon points={geometry.sourceBoard.top} fill="#20262c" stroke="#c17d2c" strokeWidth="1" />
              {[geometry.sourceChipA, geometry.sourceChipB].map((chip, i) => (
                <g key={i}>
                  <polygon points={chip.left} fill="#1a1f24" stroke="#c17d2c" strokeOpacity="0.7" strokeWidth="0.8" />
                  <polygon points={chip.right} fill="#14191e" stroke="#c17d2c" strokeOpacity="0.7" strokeWidth="0.8" />
                  <polygon points={chip.top} fill="#2a3036" stroke="#c17d2c" strokeOpacity="0.9" strokeWidth="0.8" />
                </g>
              ))}
              {/* Motor cylinder */}
              <path
                d={`M${motor.mx - motor.rx},${motor.my} L${motor.mx - motor.rx},${motor.my - motor.h} A${motor.rx},${motor.ry} 0 0 1 ${motor.mx + motor.rx},${motor.my - motor.h} L${motor.mx + motor.rx},${motor.my} A${motor.rx},${motor.ry} 0 0 1 ${motor.mx - motor.rx},${motor.my} Z`}
                fill="#181d22"
                stroke="#c17d2c"
                strokeWidth="1"
              />
              <ellipse
                cx={motor.mx}
                cy={motor.my - motor.h}
                rx={motor.rx}
                ry={motor.ry}
                fill="#2a3036"
                stroke="#c17d2c"
                strokeWidth="1"
              />
              <ellipse cx={motor.mx} cy={motor.my - motor.h} rx="4" ry="2.3" fill="#c17d2c" fillOpacity="0.8" />
            </g>

            {/* Magnetometer: mounting plate + sensor head */}
            <g aria-hidden="true">
              <polygon points={geometry.sensorBase.left} fill="#161b20" stroke="#eef1f2" strokeOpacity="0.35" strokeWidth="1" />
              <polygon points={geometry.sensorBase.right} fill="#11161a" stroke="#eef1f2" strokeOpacity="0.35" strokeWidth="1" />
              <polygon points={geometry.sensorBase.top} fill="#1b2127" stroke="#eef1f2" strokeOpacity="0.45" strokeWidth="1" />

              <polygon points={geometry.sensorBody.left} fill={`url(#${uid}-sensor-left)`} stroke="#eef1f2" strokeOpacity="0.75" strokeWidth="1" />
              <polygon points={geometry.sensorBody.right} fill={`url(#${uid}-sensor-right)`} stroke="#eef1f2" strokeOpacity="0.75" strokeWidth="1" />
              <polygon points={geometry.sensorBody.top} fill={`url(#${uid}-sensor-top)`} stroke="#eef1f2" strokeWidth="1" />

              {/* three-axis triad etched on the lid */}
              <line x1={triad.c[0]} y1={triad.c[1]} x2={triad.xA[0]} y2={triad.xA[1]} stroke="#eef1f2" strokeOpacity="0.5" strokeWidth="1" />
              <line x1={triad.c[0]} y1={triad.c[1]} x2={triad.yA[0]} y2={triad.yA[1]} stroke="#eef1f2" strokeOpacity="0.5" strokeWidth="1" />
              <line x1={triad.c[0]} y1={triad.c[1]} x2={triad.c[0]} y2={triad.c[1] - 12} stroke="#eef1f2" strokeOpacity="0.5" strokeWidth="1" />
              <circle cx={triad.c[0]} cy={triad.c[1]} r="2.5" fill="#d64127" />
            </g>

            {/* Reference: Earth-field direction through the sensor */}
            <line
              x1={SENSOR_TOP[0]}
              y1={SENSOR_TOP[1]}
              x2={SENSOR_TOP[0] + Math.cos(refAngle) * (VECTOR_BASE_LEN + 22)}
              y2={SENSOR_TOP[1] + Math.sin(refAngle) * (VECTOR_BASE_LEN + 22)}
              stroke="#eef1f2"
              strokeOpacity="0.28"
              strokeDasharray="2 4"
              aria-hidden="true"
            />

            {/* Measured field vector (updated imperatively each frame) */}
            <g aria-hidden="true">
              <line ref={vectorLine} className="gom-vector" x1={SENSOR_TOP[0]} y1={SENSOR_TOP[1]} x2={SENSOR_TOP[0]} y2={SENSOR_TOP[1]} />
              <polygon ref={vectorHead} className="gom-vector-head" points="0,0 0,0 0,0" />
            </g>
          </g>
        </svg>

        {/* HTML labels (stay legible at any size) */}
        <span className="gom-scene-label gom-scene-label--field" style={{ left: '3.5%', top: '4%' }} aria-hidden="true">
          Earth’s magnetic field →
        </span>
        <span
          className="gom-scene-label gom-scene-label--sensor"
          style={{ left: pct(SENSOR.x, VB_W), top: pct(SENSOR.y + 52, VB_H) }}
          aria-hidden="true"
        >
          Magnetometer
        </span>
        <span
          className="gom-scene-label"
          style={{ left: pct(SENSOR.x + 62, VB_W), top: pct(SENSOR_TOP[1] - 72, VB_H) }}
          aria-hidden="true"
        >
          Measured field
        </span>
        <span
          className="gom-scene-label gom-scene-label--source"
          style={{ left: pct(SOURCE.x, VB_W), top: pct(SOURCE.y + 50, VB_H) }}
          aria-hidden="true"
        >
          Onboard electronics
        </span>
        <span
          className="gom-scene-note"
          style={{ left: pct(SOURCE.x + 8, VB_W), top: pct(SOURCE.y - 128, VB_H) }}
          aria-hidden="true"
        >
          Interference is still present — it is removed from the measurement in software.
        </span>
      </div>
    </div>
  );
});
