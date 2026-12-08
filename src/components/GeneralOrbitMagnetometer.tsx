import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { generateSignal } from '../simulation/magneticSignal';
import { ensureStyles } from '../styles/injectStyles';
import { AnomalyMap, type MapHandle } from './AnomalyMap';
import { MagnetometerScene, type SceneHandle } from './MagnetometerScene';
import { SignalGraph, type GraphHandle } from './SignalGraph';

export interface GeneralOrbitMagnetometerProps {
  /** Start in the filtered state (default: raw). */
  initialFiltered?: boolean;
  /** Small section index shown above the heading, e.g. "[06]". Omit to hide. */
  sectionIndex?: string;
  /** Called whenever the visitor toggles the state. */
  onToggle?: (filtered: boolean) => void;
  className?: string;
  id?: string;
}

const MORPH_MS = 750;
const REDUCED_MOTION_TIME_S = 10.5; // a representative moment (over an anomaly peak)

const COPY = {
  raw: {
    status: 'Raw Magnetic Measurement',
    explain: 'Nearby electronics introduce interference that makes useful magnetic measurements harder to isolate.',
    button: 'Apply General Orbit Filtering',
    announce: 'Showing raw magnetic measurement.',
    graph:
      'Line graph of simulated magnetic field variation over 30 seconds. The raw measurement fluctuates rapidly by tens of nanotesla because platform interference is mixed with the Earth-field signal.',
  },
  filtered: {
    status: 'Filtered Magnetic Measurement',
    explain: 'General Orbit’s software filters platform-generated interference, recovering useful magnetic measurements.',
    button: 'View Raw Measurements',
    announce:
      'Filtering applied. Showing filtered magnetic measurement with the raw measurement as a faint reference. Its rises and dips now line up with the anomalies on the survey map.',
    graph:
      'Line graph of simulated magnetic field variation over the same 30 seconds. The filtered measurement follows a smooth underlying Earth-field pattern with small residual noise; the raw measurement remains as a faint reference.',
  },
} as const;

const easeInOutCubic = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);
  return reduced;
}

/**
 * "See the Signal Through the Noise" — a self-contained website section showing
 * a simulated magnetometer measurement before and after interference filtering.
 */
export function GeneralOrbitMagnetometer({
  initialFiltered = false,
  sectionIndex,
  onToggle,
  className,
  id,
}: GeneralOrbitMagnetometerProps) {
  const rootRef = useRef<HTMLElement>(null);
  const sceneRef = useRef<SceneHandle>(null);
  const graphRef = useRef<GraphHandle>(null);
  const mapRef = useRef<MapHandle>(null);
  const [filtered, setFiltered] = useState(initialFiltered);
  const reducedMotion = usePrefersReducedMotion();
  const signal = useMemo(() => generateSignal(), []);
  const sampleRate = (signal.t.length - 1) / signal.durationS;

  // Inject scoped styles into whichever root we live in (document or shadow root)
  // before first paint.
  useLayoutEffect(() => {
    ensureStyles(rootRef.current?.getRootNode());
  }, []);

  // Animation state lives in refs; the loop never triggers React renders.
  const anim = useRef({
    morph: initialFiltered ? 1 : 0,
    from: initialFiltered ? 1 : 0,
    target: initialFiltered ? 1 : 0,
    morphStart: 0,
    index: REDUCED_MOTION_TIME_S * sampleRate,
    lastTs: 0,
    visible: true,
    raf: 0,
  });

  const render = useCallback(() => {
    const a = anim.current;
    const n = signal.raw.length;
    const i0 = Math.max(0, Math.min(n - 1, Math.floor(a.index)));
    const i1 = Math.min(n - 1, i0 + 1);
    const frac = a.index - i0;
    const at = (arr: Float64Array) => arr[i0] + (arr[i1] - arr[i0]) * frac;
    const earth = at(signal.earth);
    const raw = at(signal.raw);
    const filt = at(signal.filtered);
    const shown = raw + a.morph * (filt - raw);
    graphRef.current?.draw(a.morph, a.index);
    sceneRef.current?.draw(shown - earth, earth);
    mapRef.current?.draw(at(signal.t));
  }, [signal]);

  const tick = useCallback(
    (ts: number) => {
      const a = anim.current;
      a.raf = 0;
      const dt = a.lastTs ? Math.min(0.1, (ts - a.lastTs) / 1000) : 0;
      a.lastTs = ts;

      // morph tween
      let morphing = false;
      if (a.morph !== a.target) {
        const p = Math.min(1, (ts - a.morphStart) / MORPH_MS);
        a.morph = a.from + (a.target - a.from) * easeInOutCubic(p);
        if (p >= 1) a.morph = a.target;
        morphing = a.morph !== a.target;
      }

      if (!reducedMotion) {
        const n = signal.raw.length - 1;
        a.index = (a.index + dt * sampleRate) % n;
      }

      render();

      if ((a.visible && !reducedMotion) || morphing) {
        a.raf = requestAnimationFrame(tick);
      } else {
        a.lastTs = 0;
      }
    },
    [reducedMotion, render, sampleRate, signal],
  );

  const kick = useCallback(() => {
    const a = anim.current;
    if (!a.raf) a.raf = requestAnimationFrame(tick);
  }, [tick]);

  // Start / stop loop; pause when scrolled offscreen.
  useEffect(() => {
    const a = anim.current;
    const el = rootRef.current;
    let io: IntersectionObserver | undefined;
    if (el && typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(
        (entries) => {
          a.visible = entries.some((e) => e.isIntersecting);
          if (a.visible) kick();
        },
        { rootMargin: '100px' },
      );
      io.observe(el);
    }
    if (reducedMotion) a.index = REDUCED_MOTION_TIME_S * sampleRate;
    render();
    kick();
    return () => {
      io?.disconnect();
      if (a.raf) cancelAnimationFrame(a.raf);
      a.raf = 0;
      a.lastTs = 0;
    };
  }, [kick, render, reducedMotion, sampleRate]);

  const toggle = useCallback(() => {
    setFiltered((prev) => {
      const next = !prev;
      const a = anim.current;
      a.from = a.morph;
      a.target = next ? 1 : 0;
      a.morphStart = performance.now();
      if (reducedMotion) a.morph = a.target;
      onToggle?.(next);
      return next;
    });
  }, [onToggle, reducedMotion]);

  // Run a frame after each toggle (covers reduced motion / paused loop).
  useEffect(() => {
    kick();
  }, [filtered, kick]);

  const copy = filtered ? COPY.filtered : COPY.raw;
  const headingId = `${useStableId()}-heading`;

  return (
    <section
      ref={rootRef}
      id={id}
      className={`gom-root${className ? ` ${className}` : ''}`}
      data-state={filtered ? 'filtered' : 'raw'}
      aria-labelledby={headingId}
    >
      <header className="gom-header">
        <div>
          <p className="gom-eyebrow">
            {sectionIndex && <span>{sectionIndex}</span>}
            <span className="gom-eyebrow-label">Interference filtering</span>
          </p>
          <h2 className="gom-title" id={headingId}>
            See the Signal <span className="gom-title-accent">Through the Noise</span>
          </h2>
        </div>
        <p className="gom-intro">
          Magnetometers measure Earth’s magnetic field, but nearby electronics can interfere with their readings. General
          Orbit’s software-defined technology helps separate that interference from the magnetic signal.
        </p>
      </header>

      <div className="gom-grid">
        <span className="gom-cross gom-cross--tl" aria-hidden="true" />
        <span className="gom-cross gom-cross--br" aria-hidden="true" />

        <div className="gom-cell gom-cell--scene">
          <p className="gom-cell-label gom-cell-label--overlay">
            <span className="gom-cell-num">(01)</span> Sensor
          </p>
          <MagnetometerScene ref={sceneRef} filtered={filtered} />
        </div>

        <div className="gom-cell gom-cell--graph">
          <div className="gom-panel">
            <p className="gom-status">
              <span className="gom-cell-num">(02)</span>
              <span className="gom-status-dot" aria-hidden="true" />
              {copy.status}
            </p>
            <p className="gom-explain">{copy.explain}</p>

            <SignalGraph ref={graphRef} signal={signal} filtered={filtered} description={copy.graph} />

            <ul className="gom-legend" aria-hidden="true">
              <li className="gom-legend-item gom-legend-item--raw">
                <span className="gom-legend-swatch" />
                Raw measurement
              </li>
              <li className="gom-legend-item gom-legend-item--filtered">
                <span className="gom-legend-swatch gom-legend-swatch--filtered" />
                Filtered measurement
              </li>
              <li className="gom-legend-item gom-legend-item--ghost">
                <span className="gom-legend-swatch gom-legend-swatch--ghost" />
                Raw (reference)
              </li>
            </ul>

            <button type="button" className="gom-action" onClick={toggle}>
              <span className="gom-action-label">{copy.button}</span>
              <span className="gom-action-icon" aria-hidden="true">
                <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M2 9h13M10 4l5 5-5 5" />
                </svg>
              </span>
            </button>
            <p className="gom-sr-only" aria-live="polite">
              {copy.announce}
            </p>
          </div>
        </div>

        <div className="gom-cell gom-cell--map">
          <AnomalyMap ref={mapRef} signal={signal} filtered={filtered} />
        </div>
      </div>

      <footer className="gom-disclaimer">
        <p>Illustrative visualization using simulated magnetic data.</p>
        <p>Field lines and the survey map are conceptual representations, not literal magnetometer imagery.</p>
      </footer>
    </section>
  );
}

// React's useId, normalised for use in id attributes.
function useStableId() {
  return 'gom' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
}

export default GeneralOrbitMagnetometer;
