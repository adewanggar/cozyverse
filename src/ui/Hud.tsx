import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { TOUCH } from '../youtube/size';
import { useStore } from '../store/useStore';
export function Hud() {
  const hover = useStore((s) => s.hover), toast = useStore((s) => s.toast), hint = useStore((s) => s.hint), phase = useStore((s) => s.phase), focused = useStore((s) => s.focused), stats = useStore((s) => s.stats), zen = useStore((s) => s.zen), set = useStore((s) => s.set);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => set({ toast: null }), 2200); return () => clearTimeout(t); }, [toast, set]);
  useEffect(() => { if (phase !== 'ready' || !hint) return; const t = setTimeout(() => set({ hint: false }), 9000); return () => clearTimeout(t); }, [phase, hint, set]);
  return <div className="pointer-events-none fixed inset-0 z-20">
    {hover && !focused && !zen && <div className="absolute top-0 left-0" style={{ transform: `translate(${hover.x}px, ${hover.y}px)` }}><span className="absolute -top-1 -left-1 size-2 rounded-full bg-cream" /><span className="ping absolute -top-2 -left-2 size-4 rounded-full ring-1 ring-cream" /><span className="glass absolute -top-4 left-4 rounded-full px-3 py-1.5 text-xs whitespace-nowrap">{hover.label}</span></div>}
    <AnimatePresence>{toast && <motion.p key={toast.id} role="status" className="glass absolute top-6 left-1/2 rounded-full px-4 py-2 text-sm" initial={{ opacity: 0, y: -12, x: '-50%' }} animate={{ opacity: 1, y: 0, x: '-50%' }} exit={{ opacity: 0, x: '-50%' }}>{toast.text}</motion.p>}
      {hint && phase === 'ready' && !focused && !zen && !toast && <motion.p key="hint" className="absolute top-[16%] left-1/2 w-max max-w-[86vw] text-center font-serif text-2xl text-cream drop-shadow-[0_2px_12px_rgb(0_0_0/.8)]" initial={{ opacity: 0, x: '-50%' }} animate={{ opacity: 1, x: '-50%' }} exit={{ opacity: 0, x: '-50%' }} transition={{ duration: 1.2, delay: 1.2 }}>Drag to look around. {TOUCH ? 'Tap' : 'Click'} things to use them.</motion.p>}</AnimatePresence>
    {stats && !zen && <p className="absolute top-4 left-4 text-xs text-cream/70 tabular-nums">{stats.fps} fps, {Math.round(stats.scale * 100)}% resolution</p>}
  </div>;
}
