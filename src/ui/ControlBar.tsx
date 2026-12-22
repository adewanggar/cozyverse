import { useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { CloudRain, Clock, Lightbulb, MapPin, Maximize, Pause, Play, Settings, SquarePlay, Volume2 } from 'lucide-react';
import { engineRef } from '../engine/ref';
import { useStore, type Panel } from '../store/useStore';
import { usePlayer } from './usePlayer';
import { toggleFullscreen } from './bits';
import { youtube } from '../youtube/YouTubeController';

function Btn({ label, active, onClick, children }: { label: string; active?: boolean; onClick: () => void; children: ReactNode }) {
  const [tip, setTip] = useState(false);
  return <button aria-label={label} aria-pressed={active} onClick={onClick} onPointerEnter={(e) => e.pointerType === 'mouse' && setTip(true)} onPointerLeave={() => setTip(false)}
    className={`relative grid size-10 place-items-center rounded-full transition-colors sm:size-11 ${active ? 'bg-cream/16 text-ember' : 'text-cream/85 hover:bg-cream/10 hover:text-cream'}`}>{children}
    {tip && <span className="glass pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 rounded-lg px-2.5 py-1 text-xs whitespace-nowrap">{label}</span>}</button>;
}
export function ControlBar() {
  const panel = useStore((s) => s.panel), set = useStore((s) => s.set), say = useStore((s) => s.say); const p = usePlayer(); const open = (x: Panel) => () => set({ panel: panel === x ? null : x }); const has = !!p.videoId && p.status !== 'error' && p.status !== 'idle'; const s = 19, w = 1.6;
  return (
    <motion.div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex flex-col items-center gap-2.5 px-2 pb-[max(1rem,env(safe-area-inset-bottom))]" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24 }} transition={{ duration: 0.5, ease: [0.2, 0.7, 0.2, 1] }}>
      {has && <div className="glass pointer-events-auto flex max-w-[min(92vw,420px)] items-center gap-2 rounded-full py-1 pr-4 pl-1 text-sm"><button aria-label={p.status === 'playing' ? 'Pause video' : 'Play video'} onClick={() => youtube.toggle()} className="grid size-8 shrink-0 place-items-center rounded-full bg-cream/12 hover:bg-cream/20">{p.status === 'playing' ? <Pause size={14} /> : <Play size={14} />}</button><span className="truncate text-cream/85">{p.title || 'YouTube video'}</span></div>}
      <nav aria-label="Scene controls" className="glass pointer-events-auto flex items-center gap-0.5 rounded-full p-1.5 sm:gap-1">
        <Btn label="Change Location" active={panel === 'location'} onClick={open('location')}><MapPin size={s} strokeWidth={w} /></Btn>
        <Btn label="Weather" active={panel === 'weather'} onClick={open('weather')}><CloudRain size={s} strokeWidth={w} /></Btn>
        <Btn label="Time" active={panel === 'time'} onClick={open('time')}><Clock size={s} strokeWidth={w} /></Btn>
        <Btn label="Ambient Sound" active={panel === 'sound'} onClick={open('sound')}><Volume2 size={s} strokeWidth={w} /></Btn>
        <Btn label="YouTube" onClick={() => engineRef.current?.setFocus(true)}><SquarePlay size={s} strokeWidth={w} /></Btn>
        <Btn label="Lighting" active={panel === 'lighting'} onClick={open('lighting')}><Lightbulb size={s} strokeWidth={w} /></Btn>
        <Btn label="Fullscreen" onClick={() => { if (!toggleFullscreen()) say('This browser does not support fullscreen'); }}><Maximize size={s - 1} strokeWidth={w} /></Btn>
        <Btn label="Settings" active={panel === 'settings'} onClick={open('settings')}><Settings size={s} strokeWidth={w} /></Btn>
      </nav>
    </motion.div>
  );
}
