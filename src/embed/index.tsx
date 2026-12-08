/**
 * Embeddable widget entry — framework-free usage on any website (Webflow,
 * WordPress, static HTML, …). React is bundled inside this file; the host page
 * does not need React or a build step.
 *
 * Three ways to use it (pick one):
 *
 *   1. Placeholder div (auto-mounts on page load):
 *        <div id="general-orbit-magnetometer"></div>
 *        <script src=".../general-orbit-magnetometer.js" defer></script>
 *
 *   2. Custom element (mounts/unmounts itself when added/removed):
 *        <general-orbit-magnetometer section-index="[06]"></general-orbit-magnetometer>
 *
 *   3. JavaScript API:
 *        const widget = GeneralOrbitMagnetometer.mount('#slot', { sectionIndex: '[06]' });
 *        widget.unmount();
 *
 * Isolation: the component renders inside an open Shadow DOM, so the host
 * site's CSS cannot restyle it and its CSS cannot leak out.
 */
import { StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { GeneralOrbitMagnetometer } from '../components/GeneralOrbitMagnetometer';
import { ensureStyles } from '../styles/injectStyles';

export const VERSION = '1.0.0';
export const TAG_NAME = 'general-orbit-magnetometer';
const AUTO_SELECTOR = '#general-orbit-magnetometer, [data-general-orbit-magnetometer]';
const HOST_CSS = ':host{display:block;width:100%}:host([hidden]){display:none}';

export interface MountOptions {
  /** Small index label above the heading, e.g. "[06]". */
  sectionIndex?: string;
  /** Start in the filtered state. */
  initialFiltered?: boolean;
  /** Callback when the visitor toggles raw/filtered. */
  onToggle?: (filtered: boolean) => void;
}

export interface MountedWidget {
  element: HTMLElement;
  unmount(): void;
}

class GeneralOrbitMagnetometerElement extends HTMLElement {
  static get observedAttributes() {
    return ['section-index', 'initial-filtered'];
  }

  private reactRoot: Root | null = null;
  private mountPoint: HTMLDivElement | null = null;
  /** Options supplied via the JS API take precedence over attributes. */
  options: MountOptions = {};

  connectedCallback() {
    if (this.reactRoot) return;
    const shadow = this.shadowRoot ?? this.attachShadow({ mode: 'open' });
    if (!shadow.querySelector('style[data-gom-host]')) {
      const hostStyle = document.createElement('style');
      hostStyle.setAttribute('data-gom-host', '');
      hostStyle.textContent = HOST_CSS;
      shadow.appendChild(hostStyle);
    }
    ensureStyles(shadow);
    this.mountPoint = document.createElement('div');
    shadow.appendChild(this.mountPoint);
    this.reactRoot = createRoot(this.mountPoint);
    this.renderComponent();
  }

  disconnectedCallback() {
    // Release React, animation frames, observers and listeners.
    this.reactRoot?.unmount();
    this.reactRoot = null;
    this.mountPoint?.remove();
    this.mountPoint = null;
  }

  attributeChangedCallback() {
    this.renderComponent();
  }

  renderComponent() {
    if (!this.reactRoot) return;
    const sectionIndex = this.options.sectionIndex ?? this.getAttribute('section-index') ?? undefined;
    const initialFiltered = this.options.initialFiltered ?? this.hasAttribute('initial-filtered');
    this.reactRoot.render(
      <StrictMode>
        <GeneralOrbitMagnetometer
          sectionIndex={sectionIndex}
          initialFiltered={initialFiltered}
          onToggle={(filtered) => {
            this.options.onToggle?.(filtered);
            this.dispatchEvent(new CustomEvent('gom-toggle', { detail: { filtered }, bubbles: true, composed: true }));
          }}
        />
      </StrictMode>,
    );
  }
}

export function define() {
  if (typeof window === 'undefined' || !('customElements' in window)) return;
  if (!customElements.get(TAG_NAME)) customElements.define(TAG_NAME, GeneralOrbitMagnetometerElement);
}

/** Mount the widget into a container element (or CSS selector). */
export function mount(target: string | Element, options: MountOptions = {}): MountedWidget {
  define();
  const container = typeof target === 'string' ? document.querySelector(target) : target;
  if (!container) throw new Error(`[GeneralOrbitMagnetometer] mount target not found: ${String(target)}`);

  const existing = container.querySelector(TAG_NAME) as GeneralOrbitMagnetometerElement | null;
  const el = existing ?? (document.createElement(TAG_NAME) as GeneralOrbitMagnetometerElement);
  el.options = { ...options };
  if (!existing) container.appendChild(el);
  else el.renderComponent();

  return {
    element: el,
    unmount() {
      el.remove(); // disconnectedCallback performs the cleanup
    },
  };
}

/** Mount into every `#general-orbit-magnetometer` / `[data-general-orbit-magnetometer]` slot. */
export function autoMount(root: ParentNode = document): MountedWidget[] {
  return Array.from(root.querySelectorAll(AUTO_SELECTOR)).map((slot) =>
    mount(slot, {
      sectionIndex: slot.getAttribute('data-section-index') ?? undefined,
      initialFiltered: slot.hasAttribute('data-initial-filtered'),
    }),
  );
}

if (typeof window !== 'undefined') {
  define();
  const scriptEl = document.currentScript as HTMLScriptElement | null;
  const autoDisabled = scriptEl?.dataset.autoMount === 'false';
  if (!autoDisabled) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => autoMount(), { once: true });
    } else {
      autoMount();
    }
  }
}
