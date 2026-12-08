# Integration guide for General Orbit's developers

The widget is one JavaScript file. React (through Preact's compatible runtime), the component, and its styles are all bundled inside it. The host page needs **no React, no npm, and no build step**.

## 1. Platform finding

We could not read generalorbit.com's HTML source directly from our environment, and the BuiltWith lookup we tried was blocked by a CAPTCHA, so **the platform is not confirmed**. There is one strong hint of **Webflow**: rendered headings contain a zero-width joiner (`Revealing‍the invisible map`), which Webflow's rich-text editor inserts. The design patterns are also consistent with a Webflow build (numbered section labels, bordered grid cards).

Nothing below depends on that guess. The widget works on Webflow, WordPress, Framer, Squarespace, or hand-written HTML.

## 2. Host the bundle

Copy `dist/embed/general-orbit-magnetometer.js`, and optionally its `.map`, to a host you control:

- **Recommended:** your own CDN or static bucket, at a versioned path such as `/assets/gom/1.0.0/general-orbit-magnetometer.js`.
- **Fine for review:** the Vercel preview deployment (`https://<deployment>/embed/general-orbit-magnetometer.js`).
- **Not possible:** Webflow's asset manager, which does not accept `.js` uploads. The file (about 50 kB) is also over the 50,000-character limit of Webflow's Embed element, so it cannot be pasted inline.

Use a versioned URL. If you change the file, change the path. That keeps caching safe and keeps the SRI hash valid.

## 3. Add it to a page

### Webflow

1. Open the page (for example **Technology** or **How it works**). Where the section should appear, add an **Embed** element (Add panel → Components → Code Embed) containing:

   ```html
   <div id="general-orbit-magnetometer" data-section-index="[06]"></div>
   ```

   `data-section-index` is optional. It sets the small orange label above the heading; leave the attribute off to hide it.

2. Under **Page settings → Custom code → Before `</body>` tag**, add:

   ```html
   <script
     src="https://YOUR-HOST/assets/gom/1.0.0/general-orbit-magnetometer.js"
     integrity="sha384-…value from integrity.json…"
     crossorigin="anonymous"
     defer
   ></script>
   ```

   If you drop `integrity`, you can also drop `crossorigin`. Keep both if you want subresource integrity. SRI requires the file to be served with `Access-Control-Allow-Origin`, which the Vercel config already sets for `/embed/*`.

3. Publish. The script finds the placeholder and mounts the section into it. Custom code runs only on the published site, not in the Webflow Designer canvas, so check the staging `.webflow.io` URL.

**Width:** the section fills its parent up to 1200 px and centres itself. Put it inside the same container or padding wrapper your other sections use. The orange corner crosses sit 14 px outside the frame on wide layouts and are hidden below 860 px, so leave at least 14 px of horizontal padding.

### Any other HTML page

Use the same two snippets: a placeholder `<div>` plus the `<script>` tag. You can also use the custom element directly:

```html
<general-orbit-magnetometer section-index="[06]"></general-orbit-magnetometer>
<script src="…/general-orbit-magnetometer.js" defer></script>
```

### JavaScript API (optional)

```js
// Disable auto-mount by adding data-auto-mount="false" to the <script> tag, then:
const widget = window.GeneralOrbitMagnetometer.mount('#my-slot', {
  sectionIndex: '[06]',
  initialFiltered: false,
  onToggle: (filtered) => console.log('filtered?', filtered),
});
widget.unmount();

// The element also dispatches a bubbling `gom-toggle` event, which you can use for analytics:
document.addEventListener('gom-toggle', (e) => console.log(e.detail.filtered));
```

Also exported: `autoMount(root?)`, `define()`, `VERSION`.

## 4. Style isolation

- The component renders inside an **open Shadow DOM**. Site-wide CSS (Webflow's `h2`, `p`, and `button` styles, for example) cannot reach it, and its CSS cannot leak out. `embed-test.html` checks this with deliberately hostile global styles.
- Inherited properties are reset at the component root, including the font, colour, `text-transform`, and `letter-spacing`.
- **Font:** the component uses `'Space Grotesk'`, falling back to system sans-serif. It **does not load the font itself**. It inherits the copy your site already loads, so there are no extra requests and no CSP impact. To use a different family, set it on the host:

  ```css
  general-orbit-magnetometer { --go-mag-font: 'Your Font', sans-serif; }
  ```

  Every design token can be overridden the same way with the `--go-mag-` prefix: `--go-mag-accent`, `--go-mag-bg`, `--go-mag-text`, `--go-mag-muted`, `--go-mag-amber`, and so on. See `src/styles/magnetometer.css`. A few stroke colours inside the SVG illustration are hard-coded to match the defaults.

## 5. Content-Security-Policy and cross-origin notes

If the site sends a CSP header:

| Directive | Needed |
|---|---|
| `script-src` | the host serving the bundle (for example `https://cdn.generalorbit.com`) |
| `style-src` | nothing extra in modern browsers: styles use constructable stylesheets (`adoptedStyleSheets`). In old browsers without that API, the fallback is a `<style>` element in the shadow root, which needs `'unsafe-inline'`. |
| `font-src`, `img-src`, `connect-src` | nothing: the widget makes **no network requests**, loads no images or fonts, and sets no cookies |

- No `eval` or `new Function`, so `'unsafe-eval'` is not needed.
- With `integrity` + `crossorigin="anonymous"`, the bundle host must send `Access-Control-Allow-Origin` (already configured in `vercel.json`).
- No analytics, tracking, storage, or third-party calls.

## 6. Lifecycle and cleanup

- Mounting happens on `DOMContentLoaded`, or immediately if the script loads later.
- Removing the element (or its placeholder `<div>`) unmounts the UI and stops the animation loop, the `IntersectionObserver`, the `ResizeObserver`, and the media-query listener. `embed-test.html` has *Remove* and *Re-add* buttons to verify this.
- The animation pauses while the section is off-screen and is disabled when the visitor prefers reduced motion.

## 7. Browser support

This covers current versions of Chrome, Edge, Firefox, and Safari (desktop and iOS), plus any browser with custom elements, Shadow DOM, and CSS container queries (Safari 16+, Chrome 105+, Firefox 110+). No WebGL is used, so no GPU fallback is needed.

## 8. Using the React component instead (optional)

If the site is ever rebuilt in React or Next.js, copy `src/components`, `src/simulation`, and `src/styles`, then:

```tsx
import { GeneralOrbitMagnetometer } from './components/GeneralOrbitMagnetometer';
<GeneralOrbitMagnetometer sectionIndex="[06]" />
```

The component injects its own scoped stylesheet. In Next.js, render it in a Client Component (`'use client'`).

## 9. Updating

```bash
npm run build:embed        # writes dist-embed/ + integrity.json
```

Upload to a **new versioned path**, update the `src` and `integrity` in Webflow, then publish.
