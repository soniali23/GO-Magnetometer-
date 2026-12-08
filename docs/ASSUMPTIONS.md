# Assumptions requiring General Orbit's approval

Please review each item. Most are one-line changes.

## Content and claims

1. **Copy.** The heading, intro, labels, and explanations use the wording in the brief exactly. The extras we added are: the eyebrow "Interference filtering"; scene labels ("Earth's magnetic field", "Magnetometer", "Measured field", "Onboard electronics"); the note "Interference is still present — it is removed from the measurement in software"; the second disclaimer line, "Field lines are a conceptual representation, not literal magnetometer imagery."; and the legend ("Raw measurement", "Filtered measurement", "Raw (reference)").
2. **Simulated data only.** No numerical performance claims appear anywhere. The y-axis shows plausible magnitudes (±100 nT of variation) to keep the graph credible. Confirm you are comfortable showing **units (nT)** at all, or we can remove the axis numbers.
3. **Filtering depiction.** The residual after filtering is set to roughly 8% of the interference plus a third of the sensor noise. It is meant to look "substantially cleaner but not perfect". Confirm this doesn't over- or under-sell the real product.
4. **Interference source.** It is shown as a generic circuit board with a motor. You might prefer a thruster, a battery pack, or no specific hardware.
5. **Sensor depiction.** It is a neutral isometric box with a three-axis marker. **It is not a General Orbit product model.** Send a product render or dimensions if you want it to look like your hardware.
6. **Section index** (`[06]`) in the preview is a placeholder. Set it with `data-section-index`, or omit it.

- **Survey-map panel (added Dec 8).** The map is simulated and is labelled "Simulated survey · not produced by the sensor". Its wording ("Navigation compares magnetic readings with maps from earlier surveys…") should be checked by General Orbit for accuracy and positioning claims.

## Brand and design

7. **Colours were pixel-sampled**, not read from the stylesheet. Please confirm `#12181E`, `#EEF1F2`, `#B5B5B5`, `#D64127`, and `#C17D2C` against the Webflow style panel.
8. **Font identified as Space Grotesk** by eye. If the site uses a different family, set `--go-mag-font` (see INTEGRATION.md). The widget does not load fonts itself.
9. **Accessibility adjustments:** small orange text uses a slightly lighter tint (`#E8644B`), and the button text uses a slightly darker orange (`#B8361F`), so both meet WCAG AA contrast. Approve, or tell us to revert to the exact brand orange.
10. **Amber** is used for interference graphics. It comes from the site's ochre card. An alternative is grey.
11. **No logo** is used. The preview page shows the text "General Orbit" only, to avoid reproducing brand assets in a review build.

## Technical

12. **Platform.** Webflow is likely but not confirmed (see INTEGRATION.md §1).
13. **Hosting.** The bundle must be hosted outside Webflow (Webflow does not accept `.js` uploads). Who will host it, and at what URL?
14. **Runtime.** The embed bundles Preact's React-compatible runtime to keep the file at about 17 kB gzipped. The full-React build is available with `EMBED_RUNTIME=react npm run build:embed`, at about 76 kB gzipped.
15. **Browser floor:** Safari 16+, Chrome 105+, Firefox 110+ (needed for container queries). Older browsers still show the content, but the layout will not adapt to narrow containers.
16. **Placement.** We suggest the Technology or How It Works page, after the "Magnetic Interference" content.
