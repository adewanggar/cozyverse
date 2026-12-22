import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { EyeOff } from 'lucide-react';
import { engineRef } from './engine/ref';
import { useStore } from './store/useStore';
import type { LocationId } from './config/locations';
import { Landing } from './ui/Landing';
import { Loading } from './ui/Loading';
import { ControlBar } from './ui/ControlBar';
import { Panels } from './ui/Panels';
import { VideoPanel } from './ui/VideoPanel';
import { Standby } from './ui/Standby';
import { Hud } from './ui/Hud';
import { toggleFullscreen } from './ui/bits';

const isTyping = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || (t.tagName === 'INPUT' && (t as HTMLInputElement).type !== 'range'));

export function App() {
  const host = useRef<HTMLDivElement>(null); const phase = useStore((s) => s.phase), panel = useStore((s) => s.panel), focused = useStore((s) => s.focused), zen = useStore((s) => s.zen), visible = useStore((s) => s.uiVisible), autoHide = useStore((s) => s.prefs.autoHide); const [peek, setPeek] = useState(false);
  const go = useCallback(async (id: LocationId) => {
    const st = useStore.getState(); st.set({ phase: 'loading', location: id, progress: 0, error: null, panel: null });
    try { if (!engineRef.current) { const { Engine } = await import('./engine/Engine'); engineRef.current ??= new Engine(host.current!); if (import.meta.env.DEV || new URLSearchParams(location.search).has('debug')) (window as any).__cozy = { engine: engineRef.current, store: useStore }; } engineRef.current.audio.unlock(); await engineRef.current.load(id); }
    catch (e) { console.error(e); st.set({ phase: 'error', error: 'Cozyverse needs WebGL 2. Turn on hardware acceleration in your browser, or try a different one.' }); }
  }, []);
  useEffect(() => () => { engineRef.current?.dispose(); engineRef.current = null; }, []);

  // idle -> hide interface
  useEffect(() => {
    if (phase !== 'ready') { useStore.getState().set({ uiVisible: true }); return; } let t = 0; const wake = () => { if (!useStore.getState().uiVisible) useStore.getState().set({ uiVisible: true }); setPeek(true); clearTimeout(t); if (autoHide > 0) t = window.setTimeout(() => { const s = useStore.getState(); setPeek(false); if (!s.panel && !s.focused) s.set({ uiVisible: false }); }, autoHide * 1000); };
    wake(); const ev = ['pointermove', 'pointerdown', 'keydown', 'wheel'] as const; ev.forEach((e) => window.addEventListener(e, wake, { passive: true })); return () => { clearTimeout(t); ev.forEach((e) => window.removeEventListener(e, wake)); };
  }, [phase, autoHide, panel, focused]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const s = useStore.getState(); if (s.phase !== 'ready') return;
      if (e.key === 'Escape') { if (isTyping(e.target)) (e.target as HTMLElement).blur(); if (s.focused) engineRef.current?.setFocus(false); else if (s.zen) s.set({ zen: false }); else if (s.panel) s.set({ panel: null }); return; }
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || isTyping(e.target)) return; const k = e.key.toLowerCase();
      if (k === 'h') s.set({ zen: !s.zen, panel: null }); else if (k === 'f') { e.preventDefault(); if (!toggleFullscreen()) s.say('This browser does not support fullscreen'); }
    };
    const size = () => engineRef.current?.panelSpace(); window.addEventListener('keydown', key); window.addEventListener('resize', size); return () => { window.removeEventListener('keydown', key); window.removeEventListener('resize', size); };
  }, []);

  const inside = phase === 'ready', chrome = inside && !zen && !focused && (visible || !!panel);
  return (
    <>
      <div ref={host} className="cozy-stage" data-testid="stage" aria-label="3D scene. Drag to look around." />
      <Standby />
      {inside && <Hud />}
      <AnimatePresence>{chrome && <ControlBar key="bar" />}</AnimatePresence>
      <AnimatePresence mode="wait">{chrome && panel && <Panels key={panel} onLocation={go} onHome={() => engineRef.current?.leave()} />}</AnimatePresence>
      <AnimatePresence>{inside && focused && !zen && <VideoPanel key="video" />}</AnimatePresence>
      <AnimatePresence>{inside && zen && peek && <motion.button key="unzen" aria-label="Leave Zen Mode" onClick={() => useStore.getState().set({ zen: false })} className="fixed right-4 bottom-4 z-30 grid size-10 place-items-center rounded-full bg-black/25 text-cream/60 hover:text-cream" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><EyeOff size={17} strokeWidth={1.6} /></motion.button>}</AnimatePresence>
      <AnimatePresence>{phase === 'landing' && <Landing key="landing" onPick={go} />}</AnimatePresence>
      <AnimatePresence>{(phase === 'loading' || phase === 'error') && <Loading key="loading" />}</AnimatePresence>
    </>
  );
}
