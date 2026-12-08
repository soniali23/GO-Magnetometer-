# The scientific simulation

**Everything shown is simulated and illustrative.** No General Orbit sensor data was provided or used. The "filter" is a conceptual model, not General Orbit's proprietary machine-learning algorithm. The component makes no accuracy or performance claims.

## What the visual is meant to teach

1. A magnetometer measures the magnetic field at its location.
2. The vehicle's own electronics and motors add fields of their own, which corrupt the measurement.
3. General Orbit's software separates that interference from the measurement and recovers the useful Earth-field signal.

## Signal model (`src/simulation/magneticSignal.ts`)

Values are **deviations from a steady background field, in nanotesla (nT)**. The total field near Michigan is roughly 50,000–55,000 nT; navigation relies on the much smaller variations on top of it. The interval is 30 s, sampled at 20 Hz (601 samples). A fixed seed makes it identical on every load.

```
rawMeasurement(t)      = earthField(t) + platformInterference(t) + sensorNoise(t)
filteredMeasurement(t) = earthField(t) + residualNoise(t)
```

| Term | Model | Why |
|---|---|---|
| `earthField` | a weak regional trend (two sinusoids, 16 nT and 6 nT) plus three Gaussian anomalies (+52, −44, +34 nT) | What a moving sensor sees when it crosses crustal magnetic anomalies: smooth variations of tens of nT. **The same function is used in both states.** |
| `platformInterference` | motor harmonics at 1.35 Hz and 3.9 Hz, a switching load that turns on for part of a 6.5 s cycle, and a slow current-dependent drift | Typical platform sources. The drift deliberately overlaps the anomaly frequency band, which is why simple low-pass filtering is not enough and adaptive or learned methods are used. |
| `sensorNoise` | white Gaussian noise, σ = 5 nT (seeded Box–Muller) | Broadband instrument noise |
| `residualNoise` | 8% of the interference plus 35% of the sensor noise | No suppression is perfect, so the recovered trace is clearly cleaner but **not perfectly smooth** |

`npm run verify:sim` checks that the data are deterministic, that both traces are built from the same `earthField` over the same interval, and that the filtered trace is much cleaner than the raw one without being perfect. The internal RMS figures (about 29 nT raw vs about 3 nT filtered) are properties of this toy model only and **must not be quoted as product performance**.

## Survey map (third panel)

`earthFieldMap(u, v)` is a 2-D version of the same model: `u` is the along-track position and `v` the cross-track offset, both in "track seconds". The regional trend depends on `u` only; each anomaly is an elongated 2-D Gaussian (cross-track width 1.5–1.9× its along-track width).

By construction, `earthFieldMap(t, 0) === earthField(t)`, and `npm run verify:sim` checks this at every sample. The bumps in the filtered trace are therefore exactly what the map predicts under the marker.

Contours are drawn every 10 nT with marching squares on a 5-unit grid. Positive levels are solid orange, negative levels are dashed amber, and the zero line is faint.

**Framing:** the map stands for an earlier magnetic survey. The panel's caption says it is simulated and not produced by the sensor. The copy says filtered readings "can be compared with the map"; it does not say the magnetometer finds the position. Real magnetic navigation correlates a sequence of filtered readings against such a map, alongside other navigation sensors.

## Transition

The graph never swaps to a different waveform. Every point moves along its own line from raw to filtered:

```
y(t) = raw(t) + m · (filtered(t) − raw(t)),   m eased from 0 → 1 over 750 ms
```

The noise visibly collapses onto the underlying signal, and the raw trace stays as a faint reference.

## Illustration conventions

- **Earth's field** is drawn as parallel, evenly spaced lines with direction chevrons. Over the size of a vehicle, the geomagnetic field is effectively uniform. The lines pass *through* the sensor and never originate from it. The view has no ground plane, so the on-screen direction is schematic. In the northern hemisphere the real field also points steeply downward (inclination around 70° in Michigan).
- **Interference** is drawn as dashed dipole loops, r = L·sin²θ, which *do* originate from the electronics package, as real platform fields do. The loops are tilted so one lobe reaches the sensor. Showing the Earth field and the interference field separately is a conceptual decomposition; physically, the sensor measures their sum.
- **After filtering**, the interference graphics dim but stay visible, with the note *"Interference is still present — it is removed from the measurement in software."* Filtering changes the processed measurement, not the physical fields. Earth's field lines never change.
- **The measured-field arrow** is a vector built from the value at the playhead. Its angle is perturbed by (measured − Earth), and its length follows the total variation. It wobbles in the raw state and settles on the dashed Earth-field reference once filtered. This is a qualitative cue, not a calibrated vector plot.
- The component **does not** suggest that a magnetometer alone gives an absolute position. The copy only describes recovering useful magnetic measurements. Map-matching and navigation-system context are left to the surrounding page.

## Grounding

General Orbit's own pages describe machine-learning interference rejection for platform noise from motors, thrusters, and onboard electronics, and the removal of booms and shielding. Public NASA material on the University of Michigan's HyMag-ADCS work describes a "Quad-Mag" DC magnetometer that uses machine learning to enable boomless magnetometry, with distributed sensors used to identify noise. The visualization stays at that level of description and does not model any specific algorithm.
