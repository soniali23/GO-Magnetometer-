import { forwardRef, useId, useImperativeHandle, useMemo, useRef } from 'react';
import { ANOMALIES, earthFieldMap, type MagneticSignal } from '../simulation/magneticSignal';

/**
 * Third panel: a simulated magnetic anomaly map (as produced by an earlier
 * survey) with the sensor's track across it. A marker moves along the track in
 * step with the graph's playhead.
 *
 * The contours are computed from `earthFieldMap`, the same model that produces
 * the Earth signal in the graph, so the bumps in the filtered trace line up
 * exactly with the anomalies the marker crosses.
 *
 * The map is NOT produced by the magnetometer and does not by itself give a
 * position: navigation systems compare filtered readings against such maps.
 */

export interface MapHandle {
  draw(timeS: number): void;
}

interface Props {
  signal: MagneticSignal;
  filtered: boolean;
}

const W = 400;
const H = 300;
const ANGLE = (-24 * Math.PI) / 180; // track heading on screen (up-right)
const PX_PER_S = 11; // map scale: screen units per track-second
const GRID = 5; // contour sampling step, screen units
const LEVEL_STEP = 10; // nT between contour lines

const COS = Math.cos(ANGLE);
const SIN = Math.sin(ANGLE);

function makeTransform(durationS: number) {
  const mid = durationS / 2;
  const toScreen = (u: number, v: number): [number, number] => {
    const du = (u - mid) * PX_PER_S;
    const dv = v * PX_PER_S;
    return [W / 2 + du * COS - dv * SIN, H / 2 + du * SIN + dv * COS];
  };
  const toMap = (x: number, y: number): [number, number] => {
    const dx = x - W / 2;
    const dy = y - H / 2;
    return [mid + (dx * COS + dy * SIN) / PX_PER_S, (-dx * SIN + dy * COS) / PX_PER_S];
  };
  return { toScreen, toMap };
}

/** Marching squares → one SVG path (line segments) per contour level. */
function contours(durationS: number) {
  const { toMap } = makeTransform(durationS);
  const nx = Math.ceil(W / GRID) + 1;
  const ny = Math.ceil(H / GRID) + 1;
  const val = new Float64Array(nx * ny);
  let lo = Infinity;
  let hi = -Infinity;
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const [u, v] = toMap(i * GRID, j * GRID);
      const f = earthFieldMap(u, v);
      val[j * nx + i] = f;
      lo = Math.min(lo, f);
      hi = Math.max(hi, f);
    }
  }

  const levels: number[] = [];
  for (let l = Math.ceil(lo / LEVEL_STEP) * LEVEL_STEP; l <= hi; l += LEVEL_STEP) levels.push(l);

  return levels.map((level) => {
    let d = '';
    const seg = (a: [number, number], b: [number, number]) => {
      d += `M${a[0].toFixed(1)},${a[1].toFixed(1)}L${b[0].toFixed(1)},${b[1].toFixed(1)}`;
    };
    for (let j = 0; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        const a = val[j * nx + i]; // top-left
        const b = val[j * nx + i + 1]; // top-right
        const c = val[(j + 1) * nx + i + 1]; // bottom-right
        const e = val[(j + 1) * nx + i]; // bottom-left
        const idx = (a > level ? 8 : 0) | (b > level ? 4 : 0) | (c > level ? 2 : 0) | (e > level ? 1 : 0);
        if (idx === 0 || idx === 15) continue;
        const x0 = i * GRID;
        const y0 = j * GRID;
        const lerp = (v1: number, v2: number) => (level - v1) / (v2 - v1);
        const T = (): [number, number] => [x0 + GRID * lerp(a, b), y0];
        const R = (): [number, number] => [x0 + GRID, y0 + GRID * lerp(b, c)];
        const B = (): [number, number] => [x0 + GRID * lerp(e, c), y0 + GRID];
        const L = (): [number, number] => [x0, y0 + GRID * lerp(a, e)];
        switch (idx) {
          case 1: case 14: seg(L(), B()); break;
          case 2: case 13: seg(B(), R()); break;
          case 3: case 12: seg(L(), R()); break;
          case 4: case 11: seg(T(), R()); break;
          case 6: case 9: seg(T(), B()); break;
          case 7: case 8: seg(L(), T()); break;
          case 5: seg(L(), T()); seg(B(), R()); break;
          case 10: seg(T(), R()); seg(L(), B()); break;
        }
      }
    }
    return { level, d };
  });
}

export const AnomalyMap = forwardRef<MapHandle, Props>(function AnomalyMap({ signal, filtered }, ref) {
  const uid = 'gom' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const markerRef = useRef<SVGCircleElement>(null);
  const trailRef = useRef<SVGLineElement>(null);

  const geo = useMemo(() => {
    const { toScreen } = makeTransform(signal.durationS);
    const lines = contours(signal.durationS);
    const maxAbs = Math.max(...lines.map((l) => Math.abs(l.level)), 1);
    const start = toScreen(0, 0);
    const end = toScreen(signal.durationS, 0);
    const marks = ANOMALIES.map((a) => {
      const [x, y] = toScreen(a.center, -1.3);
      return { x, y, positive: a.amp > 0 };
    });
    return { toScreen, lines, maxAbs, start, end, marks };
  }, [signal.durationS]);

  useImperativeHandle(
    ref,
    () => ({
      draw(timeS: number) {
        const [x, y] = geo.toScreen(timeS, 0);
        markerRef.current?.setAttribute('cx', x.toFixed(1));
        markerRef.current?.setAttribute('cy', y.toFixed(1));
        trailRef.current?.setAttribute('x2', x.toFixed(1));
        trailRef.current?.setAttribute('y2', y.toFixed(1));
      },
    }),
    [geo],
  );

  // Arrowhead at the end of the track
  const ah = (() => {
    const [x, y] = geo.end;
    const back = 9;
    const wing = 4.5;
    const bx = x - COS * back;
    const by = y - SIN * back;
    return `${x.toFixed(1)},${y.toFixed(1)} ${(bx + SIN * wing).toFixed(1)},${(by - COS * wing).toFixed(1)} ${(bx - SIN * wing).toFixed(1)},${(by + COS * wing).toFixed(1)}`;
  })();

  return (
    <div className="gom-map">
      <div className="gom-map-text">
        <p className="gom-cell-label">
          <span className="gom-cell-num">(03)</span> Survey map
        </p>
        <p className="gom-explain gom-explain--small">
          {filtered
            ? 'Filtered readings rise and fall as the sensor crosses the surveyed anomalies, so they can be compared with the map.'
            : 'Navigation compares magnetic readings with maps from earlier surveys. With interference mixed in, the readings are hard to match.'}
        </p>
        <ul className="gom-legend gom-legend--map" aria-hidden="true">
          <li className="gom-legend-item">
            <span className="gom-legend-swatch gom-legend-swatch--filtered" />
            Stronger field (+)
          </li>
          <li className="gom-legend-item">
            <span className="gom-legend-swatch gom-legend-swatch--amber" />
            Weaker field (−)
          </li>
          <li className="gom-legend-item">
            <span className="gom-legend-swatch gom-legend-swatch--track" />
            Sensor track
          </li>
        </ul>
      </div>

      <div className="gom-map-stage">
        <svg
          className="gom-map-svg"
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-labelledby={`${uid}-map-title ${uid}-map-desc`}
          focusable="false"
        >
          <title id={`${uid}-map-title`}>Simulated magnetic anomaly map with the sensor’s track</title>
          <desc id={`${uid}-map-desc`}>
            Contour map from a simulated earlier survey. The track crosses a region of stronger field, then a region of
            weaker field, then another stronger region. A marker moves along the track in step with the graph. The
            magnetometer does not create this map.
          </desc>
          <defs>
            <clipPath id={`${uid}-map-clip`}>
              <rect x="0" y="0" width={W} height={H} />
            </clipPath>
          </defs>
          <g clipPath={`url(#${uid}-map-clip)`}>
            {geo.lines.map(({ level, d }) => (
              <path
                key={level}
                d={d}
                className={
                  level > 0 ? 'gom-contour gom-contour--pos' : level < 0 ? 'gom-contour gom-contour--neg' : 'gom-contour gom-contour--zero'
                }
                style={{ strokeOpacity: level === 0 ? undefined : 0.25 + 0.6 * (Math.abs(level) / geo.maxAbs) }}
              />
            ))}

            {geo.marks.map((m, i) => (
              <text key={i} className={m.positive ? 'gom-map-mark gom-map-mark--pos' : 'gom-map-mark gom-map-mark--neg'} x={m.x} y={m.y} textAnchor="middle" dy="0.35em" aria-hidden="true">
                {m.positive ? '+' : '−'}
              </text>
            ))}

            <line className="gom-track" x1={geo.start[0]} y1={geo.start[1]} x2={geo.end[0]} y2={geo.end[1]} />
            <polygon className="gom-track-head" points={ah} />
            <line ref={trailRef} className="gom-track-trail" x1={geo.start[0]} y1={geo.start[1]} x2={geo.start[0]} y2={geo.start[1]} />
            <circle className="gom-track-start" cx={geo.start[0]} cy={geo.start[1]} r="3" />
            <circle ref={markerRef} className="gom-map-marker" r="6" cx={geo.start[0]} cy={geo.start[1]} />
          </g>
        </svg>
        <span className="gom-map-caption" aria-hidden="true">
          Simulated survey · not produced by the sensor
        </span>
      </div>
    </div>
  );
});
