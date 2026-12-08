import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { MagneticSignal } from '../simulation/magneticSignal';

/**
 * Signal graph (SVG). Axes are rendered by React; the traces and playhead are
 * updated imperatively from the parent's animation loop so a frame never
 * re-renders the component tree.
 *
 * The main trace is always drawn from the SAME simulated interval:
 *   y(t) = raw(t) + m · (filtered(t) − raw(t)),   m ∈ [0, 1]
 * so the transition literally shows the interference being removed from one
 * measurement, rather than swapping to an unrelated waveform.
 */

export interface GraphHandle {
  draw(morph: number, sampleIndex: number): void;
}

interface Props {
  signal: MagneticSignal;
  filtered: boolean;
  /** Static accessible summary, updated with state. */
  description: string;
}

const MARGIN = { top: 10, right: 10, bottom: 30, left: 46 };

export const SignalGraph = forwardRef<GraphHandle, Props>(function SignalGraph(
  { signal, filtered, description },
  ref,
) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<SVGPathElement>(null);
  const ghostRef = useRef<SVGPathElement>(null);
  const playheadRef = useRef<SVGLineElement>(null);
  const dotRef = useRef<SVGCircleElement>(null);
  const last = useRef({ morph: 0, index: 0 });
  const [size, setSize] = useState({ w: 0, h: 0 });

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      setSize((s) => (Math.abs(s.w - r.width) < 0.5 && Math.abs(s.h - r.height) < 0.5 ? s : { w: r.width, h: r.height }));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const scales = useMemo(() => {
    const iw = Math.max(1, size.w - MARGIN.left - MARGIN.right);
    const ih = Math.max(1, size.h - MARGIN.top - MARGIN.bottom);
    const { yMin, yMax, durationS } = signal;
    const x = (t: number) => MARGIN.left + (t / durationS) * iw;
    const y = (v: number) => MARGIN.top + (1 - (v - yMin) / (yMax - yMin)) * ih;
    return { x, y, iw, ih };
  }, [size, signal]);

  const pathFor = useCallback(
    (morph: number) => {
      const { raw, filtered: f, t } = signal;
      const { x, y } = scales;
      let d = '';
      for (let i = 0; i < raw.length; i++) {
        const v = raw[i] + morph * (f[i] - raw[i]);
        d += `${i === 0 ? 'M' : 'L'}${x(t[i]).toFixed(1)},${y(v).toFixed(1)}`;
      }
      return d;
    },
    [signal, scales],
  );

  const draw = useCallback(
    (morph: number, sampleIndex: number) => {
      if (!size.w) return;
      const prev = last.current;
      if (mainRef.current && (morph !== prev.morph || !mainRef.current.getAttribute('d'))) {
        mainRef.current.setAttribute('d', pathFor(morph));
      }
      last.current = { morph, index: sampleIndex };

      const n = signal.raw.length;
      const i0 = Math.max(0, Math.min(n - 1, Math.floor(sampleIndex)));
      const i1 = Math.min(n - 1, i0 + 1);
      const frac = sampleIndex - i0;
      const lerp = (arr: Float64Array) => arr[i0] + (arr[i1] - arr[i0]) * frac;
      const t = lerp(signal.t);
      const v = lerp(signal.raw) + morph * (lerp(signal.filtered) - lerp(signal.raw));
      const px = scales.x(t);
      const py = scales.y(v);
      playheadRef.current?.setAttribute('x1', px.toFixed(1));
      playheadRef.current?.setAttribute('x2', px.toFixed(1));
      dotRef.current?.setAttribute('cx', px.toFixed(1));
      dotRef.current?.setAttribute('cy', py.toFixed(1));
    },
    [size.w, pathFor, scales, signal],
  );

  useImperativeHandle(ref, () => ({ draw }), [draw]);

  // Redraw after a resize (the loop may be paused / reduced motion).
  useEffect(() => {
    if (!size.w) return;
    ghostRef.current?.setAttribute('d', pathFor(0));
    mainRef.current?.setAttribute('d', pathFor(last.current.morph));
    draw(last.current.morph, last.current.index);
  }, [size, pathFor, draw]);

  const { x, y } = scales;
  const yTicks: number[] = [];
  const step = niceStep(signal.yMax - signal.yMin, 5);
  for (let v = Math.ceil(signal.yMin / step) * step; v <= signal.yMax + 1e-9; v += step) yTicks.push(v);
  const xTicks: number[] = [];
  for (let s = 0; s <= signal.durationS + 1e-9; s += 5) xTicks.push(s);

  return (
    <div className="gom-graph" ref={wrapRef}>
      {size.w > 0 && (
        <svg
          className="gom-graph-svg"
          width={size.w}
          height={size.h}
          viewBox={`0 0 ${size.w} ${size.h}`}
          role="img"
          aria-label={description}
          focusable="false"
        >
          {/* gridlines + y labels */}
          {yTicks.map((v) => (
            <g key={`y${v}`}>
              <line className="gom-gridline" x1={MARGIN.left} x2={size.w - MARGIN.right} y1={Math.round(y(v)) + 0.5} y2={Math.round(y(v)) + 0.5} />
              <text className="gom-axis-text" x={MARGIN.left - 8} y={y(v)} dy="0.32em" textAnchor="end">
                {v > 0 ? `+${v}` : v}
              </text>
            </g>
          ))}
          {xTicks.map((s) => (
            <text key={`x${s}`} className="gom-axis-text" x={x(s)} y={size.h - MARGIN.bottom + 18} textAnchor={s === 0 ? 'start' : s >= signal.durationS ? 'end' : 'middle'}>
              {s === signal.durationS ? `${s} s` : s}
            </text>
          ))}
          <line className="gom-axisline" x1={MARGIN.left} x2={size.w - MARGIN.right} y1={size.h - MARGIN.bottom + 0.5} y2={size.h - MARGIN.bottom + 0.5} />
          <text
            className="gom-axis-text"
            transform={`translate(11 ${MARGIN.top + (size.h - MARGIN.top - MARGIN.bottom) / 2}) rotate(-90)`}
            textAnchor="middle"
          >
            Field variation (nT)
          </text>

          <path ref={ghostRef} className="gom-trace gom-trace--ghost" />
          <path ref={mainRef} className="gom-trace gom-trace--main" />

          <line ref={playheadRef} className="gom-playhead" y1={MARGIN.top} y2={size.h - MARGIN.bottom} x1={MARGIN.left} x2={MARGIN.left} />
          <circle ref={dotRef} className="gom-playhead-dot" r="4" cx={MARGIN.left} cy={MARGIN.top} />
        </svg>
      )}
      <span className="gom-sr-only">{filtered ? 'Filtered trace shown in orange with the raw trace as a faint reference.' : ''}</span>
    </div>
  );
});

function niceStep(range: number, target: number) {
  const raw = range / target;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / mag;
  const nice = norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10;
  return nice * mag;
}
