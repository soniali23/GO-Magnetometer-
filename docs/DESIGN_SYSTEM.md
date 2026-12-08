# Design system: what we took from generalorbit.com

We inspected `/`, `/technology`, and `/how-it-works` on 7 December 2026 in a headless Chromium browser (accessibility tree plus rendered screenshots).

**Method and limitation:** our environment could not download the site's HTML or CSS files, so we could not read CSS variables or `@font-face` rules directly. Colours were **pixel-sampled from rendered screenshots**, which gives exact sRGB values for flat fills such as backgrounds, borders, and solid text. The font family was **identified visually**. Please confirm both against the Webflow style panel (see ASSUMPTIONS.md).

## Colour

| Token | Value | Where it appears on the site | Sampling confidence |
|---|---|---|---|
| `--gom-bg` | `#12181E` | page background (near-black navy; subtle gradients vary from `#12181E` to `#1A1A1F`) | high |
| `--gom-text` | `#EEF1F2` | headings, nav text, light button background | high |
| `--gom-muted` | `#B5B5B5` | body copy | high |
| `--gom-accent` | `#D64127` | active nav cell, accent headings, section numbers, 1 px card borders, `+` markers | high |
| `--gom-amber` | `#C17D2C` | ochre card ("Electromagnetic Interference") | medium (textured fill) |
| nav and grid rule | `#373737` | 1 px borders of the nav grid | high |
| (rust) | `#7C271B` | dark red card; not used in the component | medium |

Added for accessibility. These are **derived** from the site's colours, not sampled from it:

- `--gom-accent-text` `#E8644B`: a lighter tint of the accent for **small** orange text. `#D64127` on `#12181E` measures about 3.9:1, which passes WCAG AA for large text and UI elements but not body-size text.
- `--gom-accent-on-light` `#B8361F`: a darker accent for button text on the off-white button (about 5:1). The site's own pairing, `#D64127` on `#EEF1F2`, measures about 4:1.
- `--gom-subtle` `#8F9499`: axis labels and the disclaimer (about 6:1 on the background).

The interference graphics use **amber** rather than a new colour. That keeps the palette within the site's own colours, with no blue or purple and no glow effects.

## Typography

- **Family:** Space Grotesk (identified visually by its single-storey `y`, geometric `G`, and tall `f`). It is used on the site for headings, navigation, and body copy.
- **Headings:** uppercase, medium weight, very tight leading (about 0.95), slight negative tracking. Two-tone treatment, with part of the heading in `#D64127` (for example "THE **SCIENCE BEHIND** OUR TECHNOLOGY" and "INTELLIGENCE. **FLEXIBILITY.** SCALABILITY.").
- **Section labels:** small orange bracketed numbers (`[05]`, `(03)`), sometimes paired with a small uppercase word ("Systems", "Approach").
- **Body:** about 16–18 px, grey `#B5B5B5`, line height about 1.6.

## Components and patterns we reused

- **Button:** square corners, off-white `#EEF1F2` fill with orange text, and a separate square arrow cell (`Contact Us | →`). Our toggle copies this, including the arrow cell, which rotates to point back when the action is "View Raw Measurements". On hover, both cells fill with the accent.
- **Borders:** 1 px hairlines, no radius, no shadows. Cards use 1 px orange outlines; the nav uses 1 px `#373737`.
- **Crosshair `+` markers** at section corners, in white or orange, about 56 px. We use smaller orange crosses at two corners of the frame.
- **Line-art illustration:** thin red and white wireframes (globe, satellite, polar grid). This is why the sensor scene is an **isometric SVG wireframe** rather than a lit 3D render: it matches the site's existing illustrations and avoids WebGL weight.
- **Width:** content sits in a 1200 px column (40 px gutters at a 1280 px viewport).
- **Motion:** restrained fades and parallax. We keep to opacity and colour transitions (600–750 ms) and one slow playhead.
