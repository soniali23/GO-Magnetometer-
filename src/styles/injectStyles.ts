import cssText from './magnetometer.css?inline';

const STYLE_ID = 'general-orbit-magnetometer-styles';
const adopted = new WeakMap<Document | ShadowRoot, CSSStyleSheet>();

export const componentCss: string = cssText;

/**
 * Ensure the component stylesheet is present in the given root (the document,
 * or the Shadow DOM used by the embed build). Idempotent.
 *
 * Prefers constructable stylesheets (`adoptedStyleSheets`), which are not
 * blocked by a strict `style-src` Content-Security-Policy; falls back to a
 * <style> element in older browsers.
 */
export function ensureStyles(root: Node | null | undefined): void {
  if (!root) return;
  const target = (root instanceof ShadowRoot || root instanceof Document ? root : document) as
    | Document
    | ShadowRoot;

  if (adopted.has(target)) return;

  const supportsAdopted =
    'adoptedStyleSheets' in target &&
    typeof CSSStyleSheet !== 'undefined' &&
    'replaceSync' in CSSStyleSheet.prototype;

  if (supportsAdopted) {
    try {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(cssText);
      target.adoptedStyleSheets = [...target.adoptedStyleSheets, sheet];
      adopted.set(target, sheet);
      return;
    } catch {
      /* fall through to <style> */
    }
  }

  const container = target instanceof Document ? target.head : target;
  if (container.querySelector?.(`#${STYLE_ID}`)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = cssText;
  container.appendChild(style);
  adopted.set(target, null as unknown as CSSStyleSheet);
}
