import type { Engine } from './Engine';
/** The live engine, kept out of React state. Typed import only, so the landing page ships without three.js. */
export const engineRef: { current: Engine | null } = { current: null };
