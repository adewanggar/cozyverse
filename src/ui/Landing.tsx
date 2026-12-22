import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Headphones } from 'lucide-react';
import { LOCATIONS, type LocationId } from '../config/locations';

const src = (id: LocationId) => `${import.meta.env.BASE_URL}previews/${id}.webp`;
export function Landing({ onPick }: { onPick: (id: LocationId) => void }) {
  const [focus, setFocus] = useState<LocationId>('drive'); const [picked, setPicked] = useState<LocationId | null>(null);
  const pick = (id: LocationId) => { if (picked) return; setPicked(id); onPick(id); };
  return (
    <motion.main className="scroll fixed inset-0 z-20 overflow-y-auto bg-ink" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.8 }}>
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden>
        <AnimatePresence>
          <motion.img key={focus} src={src(focus)} alt="" className="absolute inset-0 size-full scale-110 object-cover blur-2xl" initial={{ opacity: 0 }} animate={{ opacity: 0.5 }} exit={{ opacity: 0 }} transition={{ duration: 1.4 }} />
        </AnimatePresence>
        <div className="absolute inset-0 bg-linear-to-b from-ink/55 via-ink/60 to-ink" />
      </div>
      <div className="relative mx-auto flex min-h-full max-w-[1500px] flex-col px-5 pt-14 pb-10 sm:px-10 lg:pt-[9vh]">
        <motion.header initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1.1, ease: [0.2, 0.7, 0.2, 1] }} className="mb-9 flex flex-wrap items-end justify-between gap-x-10 gap-y-4 lg:mb-12">
          <div>
            <h1 className="font-serif text-[clamp(3.6rem,9vw,8rem)] leading-[0.86] tracking-[-0.02em]">Cozyverse</h1>
            <p className="mt-4 text-lg text-cream/80 sm:text-xl">Your little escape from the world.</p>
          </div>
          <p className="flex items-center gap-2.5 text-sm text-dim"><Headphones size={17} strokeWidth={1.6} /> Best with headphones</p>
        </motion.header>
        <section aria-label="Choose a place" className="grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
          {LOCATIONS.map((l, i) => (
            <motion.button key={l.id} data-loc={l.id} onClick={() => pick(l.id)} onPointerEnter={() => setFocus(l.id)} onFocus={() => setFocus(l.id)}
              initial={{ opacity: 0, y: 34 }} animate={picked && picked !== l.id ? { opacity: 0, y: 0, scale: 0.97 } : { opacity: 1, y: 0, scale: 1 }} transition={{ duration: picked ? 0.5 : 0.9, delay: picked ? 0 : 0.15 + i * 0.07, ease: [0.2, 0.7, 0.2, 1] }}
              className="group relative isolate aspect-[16/10] overflow-hidden rounded-[28px] bg-[#1a1617] text-left shadow-[0_24px_60px_rgb(0_0_0/.45)]">
              <img src={src(l.id)} alt="" loading={i < 3 ? 'eager' : 'lazy'} className="absolute inset-0 -z-10 size-full object-cover transition-transform duration-[1800ms] ease-out group-hover:scale-[1.07] group-focus-visible:scale-[1.07]" />
              <span className="absolute inset-0 -z-10 bg-linear-to-t from-black/82 via-black/18 to-transparent" />
              <span className="absolute inset-0 -z-10 opacity-0 transition-opacity duration-700 group-hover:opacity-100" style={{ background: `radial-gradient(90% 70% at 50% 110%, ${l.accent}55, transparent 70%)` }} />
              <span className="absolute inset-0 rounded-[28px] ring-1 ring-white/10 transition-all duration-500 ring-inset group-hover:ring-white/25" />
              <span className="absolute inset-x-0 bottom-0 block p-6">
                <span className="block font-serif text-[2rem] leading-none">{l.name}</span>
                <span className="mt-2 block text-[0.95rem] text-cream/78">{l.short}</span>
              </span>
            </motion.button>
          ))}
        </section>
      </div>
      <AnimatePresence>{picked && <motion.img key="zoom" src={src(picked)} alt="" className="fixed inset-0 z-30 size-full object-cover" initial={{ opacity: 0, scale: 1.02 }} animate={{ opacity: 1, scale: 1.12 }} transition={{ opacity: { duration: 0.9, delay: 0.1 }, scale: { duration: 3, ease: 'easeOut' } }} />}</AnimatePresence>
    </motion.main>
  );
}
