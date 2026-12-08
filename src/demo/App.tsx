import { GeneralOrbitMagnetometer } from '../components/GeneralOrbitMagnetometer';

/**
 * Preview page only. It approximates the surrounding generalorbit.com page
 * (dark background, bordered top bar, section rhythm) so the component can be
 * reviewed in context. None of this file is needed for integration.
 */
export function App() {
  return (
    <div className="demo-page">
      <header className="demo-bar">
        <span className="demo-brand">General Orbit</span>
        <span className="demo-bar-cell">Component preview</span>
        <a className="demo-bar-cell demo-bar-link" href="./embed-test.html">
          Embed test page
        </a>
      </header>

      <p className="demo-note">
        Review build for General Orbit · prepared by the University of Michigan UpRound Ventures accelerator pod. This
        page is not the live website.
      </p>

      <main className="demo-main">
        <GeneralOrbitMagnetometer sectionIndex="[06]" />
      </main>

      <footer className="demo-footer">Preview environment · simulated data only</footer>
    </div>
  );
}
