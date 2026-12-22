import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { locationById, WEATHER_MIX, type LocationId, type SoundId, type TimeId, type WeatherId } from '../config/locations';
import { detectQuality, isMobile, type QualityId } from '../engine/Quality';
import type { ControlValue } from '../engine/Environment';

export type Panel = 'location' | 'weather' | 'time' | 'sound' | 'lighting' | 'settings' | null;
export type Phase = 'landing' | 'loading' | 'ready' | 'error';
export interface ControlView { id: string; label: string; icon: string; group: string; kind: 'toggle' | 'range' | 'color' | 'choice'; value: ControlValue; min?: number; max?: number; step?: number; options?: { value: ControlValue; label: string; color?: string }[] }
type Mix = Partial<Record<SoundId, number>>;
interface Prefs { quality: QualityId; master: number; ytVolume: number; sensitivity: number; reduceMotion: boolean; autoHide: number; adaptive: boolean; fps: boolean }
interface State {
  phase: Phase; location: LocationId | null; progress: number; error: string | null; panel: Panel; focused: boolean; zen: boolean; uiVisible: boolean; hint: boolean;
  hover: { label: string; x: number; y: number } | null; toast: { id: number; text: string } | null; controls: ControlView[]; stats: { fps: number; scale: number } | null; recent: { id: string; title: string }[];
  prefs: Prefs; mixes: Partial<Record<LocationId, Mix>>; scenes: Partial<Record<LocationId, { weather: WeatherId; time: TimeId }>>; objects: Partial<Record<LocationId, Record<string, ControlValue>>>;
  set: (p: Partial<State>) => void; pref: <K extends keyof Prefs>(k: K, v: Prefs[K]) => void; setLevel: (id: SoundId, v: number) => void; setWeather: (w: WeatherId) => void; setTime: (t: TimeId) => void; say: (t: string) => void; resetScene: () => void; addRecent: (id: string, title: string) => void;
}
export const sceneOf = (s: State, id: LocationId) => s.scenes[id] ?? locationById(id).defaults;
export const mixOf = (s: State, id: LocationId): Mix => s.mixes[id] ?? locationById(id).mix;
let toastId = 0;
export const useStore = create<State>()(persist((set, get) => ({
  phase: 'landing', location: null, progress: 0, error: null, panel: null, focused: false, zen: false, uiVisible: true, hint: true, hover: null, toast: null, controls: [], stats: null, recent: [],
  prefs: { quality: detectQuality(), master: 0.75, ytVolume: 60, sensitivity: 1, reduceMotion: typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches, autoHide: 5, adaptive: true, fps: false },
  mixes: {}, scenes: {}, objects: {},
  set: (p) => set(p), pref: (k, v) => set((s) => ({ prefs: { ...s.prefs, [k]: v } })),
  setLevel: (id, v) => { const l = get().location; if (l) set((s) => ({ mixes: { ...s.mixes, [l]: { ...mixOf(s, l), [id]: v } } })); },
  setWeather: (w) => { const l = get().location; if (l) set((s) => ({ scenes: { ...s.scenes, [l]: { ...sceneOf(s, l), weather: w } }, mixes: { ...s.mixes, [l]: { ...mixOf(s, l), ...WEATHER_MIX[w] } } })); },
  setTime: (t) => { const l = get().location; if (l) set((s) => ({ scenes: { ...s.scenes, [l]: { ...sceneOf(s, l), time: t } } })); },
  say: (text) => set({ toast: { id: ++toastId, text } }),
  resetScene: () => { const l = get().location; if (l) set((s) => ({ scenes: { ...s.scenes, [l]: undefined }, mixes: { ...s.mixes, [l]: undefined }, objects: { ...s.objects, [l]: undefined } })); },
  addRecent: (id, title) => set((s) => ({ recent: [{ id, title }, ...s.recent.filter((r) => r.id !== id)].slice(0, 6) })),
}), { name: 'cozyverse', version: 2,
  // v1 started strong phones on Medium, which ran hot. Move them to Low once; Medium can be chosen again in Settings.
  migrate: (old, v) => { const s = old as State; if (v < 2 && s?.prefs?.quality === 'medium' && isMobile()) s.prefs.quality = 'low'; return s; },
  partialize: (s) => ({ prefs: s.prefs, mixes: s.mixes, scenes: s.scenes, objects: s.objects, recent: s.recent, hint: s.hint }) as unknown as State }));
