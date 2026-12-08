// Public entry for React consumers (e.g. a Next.js or Vite site).
// Non-React sites should use the embed bundle instead (see docs/INTEGRATION.md).
export { GeneralOrbitMagnetometer, default } from './components/GeneralOrbitMagnetometer';
export type { GeneralOrbitMagnetometerProps } from './components/GeneralOrbitMagnetometer';
export { generateSignal, earthField, platformInterference } from './simulation/magneticSignal';
export type { MagneticSignal, SignalOptions } from './simulation/magneticSignal';
