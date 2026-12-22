import { motion } from 'framer-motion';
import { locationById } from '../config/locations';
import { useStore } from '../store/useStore';
export function Loading() {
  const id = useStore((s) => s.location), p = useStore((s) => s.progress), err = useStore((s) => (s.phase === 'error' ? s.error : null)); if (!id) return null; const l = locationById(id);
  return (
    <motion.div className="fixed inset-0 z-40 flex items-end overflow-hidden bg-ink" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.9 }} role="status" aria-live="polite">
      <motion.img src={`${import.meta.env.BASE_URL}previews/${id}.webp`} alt="" className="absolute inset-0 size-full object-cover" initial={{ scale: 1.12 }} animate={{ scale: 1.2 }} transition={{ duration: 9, ease: 'linear' }} />
      <div className="absolute inset-0 bg-linear-to-t from-ink via-ink/50 to-ink/25" />
      <div className="relative w-full px-7 pb-16 sm:px-14 sm:pb-20">
        <h2 className="font-serif text-5xl leading-none sm:text-7xl">{l.name}</h2>
        <p className="mt-4 max-w-md text-cream/80">{err ?? l.blurb}</p>
        {err ? <div className="mt-6 flex gap-3"><button className="rounded-full bg-cream px-5 py-2.5 text-sm font-medium text-ink" onClick={() => location.reload()}>Reload</button><button className="rounded-full px-5 py-2.5 text-sm ring-1 ring-cream/30" onClick={() => { useStore.getState().pref('quality', 'low'); location.reload(); }}>Reload in Low quality</button></div>
          : <div className="mt-8 h-px w-full max-w-xl bg-cream/20"><motion.div className="h-px origin-left bg-ember shadow-[0_0_14px_2px_rgb(255_179_122/.6)]" animate={{ scaleX: Math.max(0.02, p) }} initial={{ scaleX: 0 }} transition={{ ease: 'easeOut', duration: 0.5 }} /></div>}
      </div>
    </motion.div>
  );
}
