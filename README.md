# General Orbit — Interactive Magnetometer Section

An interactive website section, **“See the Signal Through the Noise”**, that shows a simulated magnetometer measurement before and after interference filtering. Built by the University of Michigan UpRound Ventures accelerator pod for General Orbit.

It ships in two forms:

| Deliverable | For | Output |
|---|---|---|
| **Embeddable widget** | generalorbit.com (Webflow or any HTML site). No React or build step needed on the host. | `general-orbit-magnetometer.js`, one file of about 17 kB gzipped |
| **React component** | A React or Next.js codebase, if the site ever moves to one | `src/components/GeneralOrbitMagnetometer.tsx` |

The Vite app in this repo is only a **preview environment** for review on Vercel.

---

## Quick start

Requires Node.js 20.19 or newer (tested on Node 22).

```bash
npm install
npm run dev          # preview app at http://localhost:5173
```

### Build

```bash
npm run build        # type-check + preview app + embed bundle -> dist/
npm run preview      # serve dist/ at http://localhost:4173
```

`npm run build` writes:

```
dist/index.html                     component in a page styled like generalorbit.com
dist/embed-test.html                plain-HTML page that loads ONLY the embed bundle
dist/embed/general-orbit-magnetometer.js       ← the file General Orbit hosts
dist/embed/general-orbit-magnetometer.esm.js   (ES-module variant)
dist/embed/integrity.json           sizes + SRI hashes
```

To build only the hand-off widget into `dist-embed/`, run:

```bash
npm run build:embed
```

Other checks:

```bash
npm run typecheck
npm run verify:sim   # checks the simulation is deterministic and the raw/filtered model is consistent
```

> `embed-test.html` needs the built bundle, so review it with `npm run build && npm run preview` rather than `npm run dev`.

---

## Deploy the preview to Vercel

No environment variables are needed. `vercel.json` sets the build command, the output directory, and CORS/cache headers for `/embed/*`.

**Option A: CLI** (no global install needed)

```bash
cd general-orbit-magnetometer
npm install
npm run build          # optional: confirms the build works locally
npx vercel login       # opens the browser to sign in
npx vercel --prod      # first run asks a few setup questions; see below
```

First-run answers: **Set up and deploy?** Y. **Which scope?** your account or team. **Link to existing project?** N. **Project name?** for example `general-orbit-magnetometer`. **In which directory is your code located?** `./`. Vercel then reads `vercel.json` (build `npm run build`, output `dist`): answer **N** to "modify these settings?". When it finishes, the CLI prints the production URL.

To redeploy after changes, run `npx vercel --prod` again. To get a preview URL that doesn't touch production, run `npx vercel` with no flag.

**Option B: Git**

1. Push this folder to a GitHub repository.
2. In Vercel, go to **Add New → Project**, import the repository, and click **Deploy**. The framework, build command, and output directory are read from `vercel.json`.

After the deploy, open:
- `https://<your-deployment>/`: the preview page
- `https://<your-deployment>/embed-test.html`: the widget running alone on a page with deliberately hostile CSS
- `https://<your-deployment>/embed/general-orbit-magnetometer.js`: the hostable bundle

---

## Project structure

```
src/
  components/
    GeneralOrbitMagnetometer.tsx   section layout, state, animation loop (reusable)
    MagnetometerScene.tsx          isometric SVG illustration (sensor, field lines, interference)
    AnomalyMap.tsx                 survey-map panel: contours computed from the same field model
    SignalGraph.tsx                SVG signal graph with the raw→filtered transition
  simulation/
    magneticSignal.ts              deterministic synthetic data model
  styles/
    magnetometer.css               scoped styles (gom- prefix, design tokens)
    injectStyles.ts                injects the CSS into the document or a shadow root
  embed/
    index.tsx                      framework-free widget: custom element + mount() API
  demo/                            preview-only page chrome (not needed for integration)
  index.ts                         React entry point
docs/
  INTEGRATION.md                   for General Orbit's developers (Webflow steps, CSP, hosting)
  SCIENCE.md                       explanation of the simulation
  DESIGN_SYSTEM.md                 tokens sampled from generalorbit.com and how they were found
  ASSUMPTIONS.md                   items that need General Orbit's approval
scripts/                           SRI hash generation and simulation checks
```

## How it works

- **One control.** The button switches between *Apply General Orbit Filtering* and *View Raw Measurements*. The state change is announced to screen readers.
- **Same interval in both states.** The graph always plots one 30-second simulated measurement. Filtering animates each point from `raw(t)` to `filtered(t)` over 750 ms, and the raw trace stays visible as a faint reference.
- **Three linked panels.** (01) Sensor, (02) Measurement, (03) Survey map. The map's contours are computed from the same field model as the graph's Earth signal, so after filtering, the line's peak at 10 s, dip at 20 s, and peak at 26 s line up with the anomalies the track marker crosses. The map is labelled as a simulated earlier survey: it is not produced by the sensor.
- **Scene and graph are linked.** A playhead moves through the 30 seconds of data. The *measured field* arrow on the sensor is driven by the value at the playhead: it wobbles in the raw state and settles along Earth's field direction once filtering is applied. Earth's field lines never change. The interference source stays visible but dims, with a note that it is still physically present.
- **Performance.** The visuals are SVG, so there is no WebGL. Animation runs in a single `requestAnimationFrame` loop that writes SVG attributes directly, with no React re-renders per frame. The loop pauses when the section is off-screen, stops on unmount, and is disabled under `prefers-reduced-motion`.
- **Responsive to its own width.** CSS container queries give three columns at 1100 px and wider, sensor + graph with the map as a full-width row from 860 to 1099 px, and a single stacked column below 860 px, whatever the page layout around it.

See `docs/INTEGRATION.md` to embed the widget.
