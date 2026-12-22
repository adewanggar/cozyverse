import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { SquarePlay } from 'lucide-react';
import { useStore } from '../store/useStore';
import { SCREEN_PX, TOUCH } from '../youtube/size';
import { youtube } from '../youtube/YouTubeController';
/** Idle face of the device, drawn on the same in-world element the iframe uses. */
export function Standby() {
  const loc = useStore((s) => s.location), focused = useStore((s) => s.focused); const [now, set] = useState(() => new Date()); useEffect(() => { const t = setInterval(() => set(new Date()), 10000); return () => clearInterval(t); }, []);
  return createPortal(<div className="flex h-[540px] w-[960px] origin-top-left flex-col justify-between overflow-hidden p-12 text-cream" style={{ transform: `scale(${SCREEN_PX.w / 960})`, background: 'radial-gradient(120% 130% at 12% 0%, #6b3a2a 0%, #2b1a22 46%, #0e0c13 100%)' }}>
    <div className="flex items-start justify-between"><span className="font-serif text-[120px] leading-[0.8]">{now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}</span><span className="text-[24px] text-cream/70">{now.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })}</span></div>
    <div className="flex items-center gap-6"><span className="grid size-[84px] place-items-center rounded-full bg-cream/14"><SquarePlay size={42} strokeWidth={1.5} /></span><span className="text-[34px]">{focused ? 'Choose something to watch' : TOUCH || loc === 'train' ? 'Tap to watch YouTube' : 'Click to watch YouTube'}</span></div>
  </div>, youtube.standby);
}
