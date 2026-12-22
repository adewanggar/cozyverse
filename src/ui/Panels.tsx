import { motion } from 'framer-motion';
import { Eye, House, RotateCcw, X } from 'lucide-react';
import { LOCATIONS, SOUNDS, TIMES, WEATHERS, locationById, type LocationId, type SoundId, type TimeId, type WeatherId } from '../config/locations';
import { engineRef } from '../engine/ref';
import type { QualityId } from '../engine/Quality';
import { TOUCH } from '../youtube/size';
import { mixOf, sceneOf, useStore } from '../store/useStore';
import { Row, Slider, Switch } from './bits';
import { Icon } from './Icon';

const TITLE = { location: 'Change location', weather: 'Weather', time: 'Time of day', sound: 'Ambient sound', lighting: 'Lighting and objects', settings: 'Settings' } as const;
export function Panels({ onLocation, onHome }: { onLocation: (id: LocationId) => void; onHome: () => void }) {
  const panel = useStore((s) => s.panel), set = useStore((s) => s.set); if (!panel) return null;
  return (
    <motion.section key={panel} role="dialog" aria-label={TITLE[panel]} className={`glass scroll fixed inset-x-2 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 mx-auto max-h-[min(62vh,540px)] overflow-y-auto rounded-3xl p-5 ${panel === 'location' ? 'max-w-3xl' : 'max-w-md'}`} initial={{ opacity: 0, y: 18, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12 }} transition={{ duration: 0.32, ease: [0.2, 0.7, 0.2, 1] }}>
      <header className="mb-4 flex items-center justify-between"><h2 className="font-serif text-2xl leading-none">{TITLE[panel]}</h2><button aria-label="Close" onClick={() => set({ panel: null })} className="-mr-1 grid size-8 place-items-center rounded-full text-dim hover:bg-cream/10 hover:text-cream"><X size={17} /></button></header>
      {panel === 'location' && <LocationPanel onLocation={onLocation} onHome={onHome} />}{panel === 'weather' && <WeatherPanel />}{panel === 'time' && <TimePanel />}{panel === 'sound' && <SoundPanel />}{panel === 'lighting' && <LightingPanel />}{panel === 'settings' && <SettingsPanel />}
    </motion.section>
  );
}
function LocationPanel({ onLocation, onHome }: { onLocation: (id: LocationId) => void; onHome: () => void }) {
  const cur = useStore((s) => s.location);
  return <><div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{LOCATIONS.map((l) => <button key={l.id} disabled={l.id === cur} onClick={() => onLocation(l.id)} className={`group relative aspect-[16/10] overflow-hidden rounded-2xl text-left ring-1 ${l.id === cur ? 'cursor-default ring-ember' : 'ring-cream/10 hover:ring-cream/40'}`}><img src={`${import.meta.env.BASE_URL}previews/${l.id}.webp`} alt="" className="absolute inset-0 size-full object-cover transition-transform duration-700 group-enabled:group-hover:scale-105" /><span className="absolute inset-0 bg-linear-to-t from-black/75 to-transparent" /><span className="absolute inset-x-3 bottom-2.5 text-sm leading-tight font-medium">{l.name}</span></button>)}</div>
    <button onClick={onHome} className="mt-4 flex items-center gap-2 rounded-full px-1 py-1.5 text-sm text-dim hover:text-cream"><House size={16} strokeWidth={1.6} /> Back to the front page</button></>;
}
function Choice({ on, icon, label, onClick }: { on: boolean; icon: string; label: string; onClick: () => void }) {
  return <button aria-pressed={on} onClick={onClick} className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-left text-sm transition-colors ${on ? 'bg-cream/16 text-cream ring-1 ring-ember/60' : 'bg-cream/5 text-cream/80 hover:bg-cream/10'}`}><Icon name={icon} size={18} className={on ? 'text-ember' : ''} />{label}</button>;
}
function WeatherPanel() {
  const loc = useStore((s) => s.location)!, cur = useStore((s) => sceneOf(s, loc).weather), setW = useStore((s) => s.setWeather);
  return <div className="grid grid-cols-2 gap-2">{locationById(loc).weathers.map((w: WeatherId) => <Choice key={w} on={w === cur} icon={WEATHERS[w].icon} label={WEATHERS[w].label} onClick={() => setW(w)} />)}</div>;
}
function TimePanel() {
  const loc = useStore((s) => s.location)!, cur = useStore((s) => sceneOf(s, loc).time), setT = useStore((s) => s.setTime);
  return <div className="grid grid-cols-2 gap-2">{(Object.keys(TIMES) as TimeId[]).map((t) => <Choice key={t} on={t === cur} icon={TIMES[t].icon} label={TIMES[t].label} onClick={() => setT(t)} />)}</div>;
}
function SoundPanel() {
  const loc = useStore((s) => s.location)!, mix = useStore((s) => mixOf(s, loc)), setL = useStore((s) => s.setLevel), master = useStore((s) => s.prefs.master), yt = useStore((s) => s.prefs.ytVolume), pref = useStore((s) => s.pref);
  return <div>
    <Row label="All ambience"><div className="w-44"><Slider label="Ambience volume" value={master} onChange={(v) => pref('master', v)} /></div></Row>
    <Row label="YouTube volume"><div className="w-44"><Slider label="YouTube volume" value={yt} max={100} step={1} onChange={(v) => pref('ytVolume', v)} /></div></Row>
    <hr className="my-3 border-cream/10" />
    {(Object.keys(SOUNDS) as SoundId[]).map((id) => { const v = mix[id] ?? 0; return <Row key={id} label={SOUNDS[id].label} icon={<Icon name={SOUNDS[id].icon} size={17} className={v > 0 ? 'text-ember' : ''} />}><div className="w-44"><Slider label={SOUNDS[id].label} value={v} onChange={(x) => setL(id, x)} /></div></Row>; })}
  </div>;
}
function LightingPanel() {
  const controls = useStore((s) => s.controls), reset = useStore((s) => s.resetScene), loc = useStore((s) => s.location)!; const e = engineRef.current; const groups = [...new Set(controls.map((c) => c.group))];
  return <div>{groups.map((g) => <div key={g} className="mb-4"><h3 className="mb-1 text-xs text-dim">{g}</h3>{controls.filter((c) => c.group === g).map((c) => <Row key={c.id} label={c.label} icon={<Icon name={c.icon} size={17} />}>
    {c.kind === 'toggle' && <Switch label={c.label} on={!!c.value} onChange={(v) => e?.setControl(c.id, v)} />}
    {c.kind === 'range' && <div className="w-40"><Slider label={c.label} min={c.min} max={c.max} step={c.step ?? 0.01} value={c.value as number} onChange={(v) => e?.setControl(c.id, v)} /></div>}
    {c.kind === 'color' && <div className="flex gap-2">{c.options!.map((o) => <button key={String(o.value)} aria-label={`${c.label}: ${o.label}`} aria-pressed={o.value === c.value} onClick={() => e?.setControl(c.id, o.value)} className={`size-6 pointer-coarse:size-8 rounded-full transition-transform hover:scale-110 ${o.value === c.value ? 'ring-2 ring-cream ring-offset-2 ring-offset-[#1b1616]' : ''}`} style={{ background: o.color }} />)}</div>}
    {c.kind === 'choice' && <div className="flex rounded-full bg-cream/8 p-0.5">{c.options!.map((o) => <button key={String(o.value)} aria-pressed={o.value === c.value} onClick={() => e?.setControl(c.id, o.value)} className={`rounded-full px-2.5 py-1 text-xs ${o.value === c.value ? 'bg-cream/20 text-cream' : 'text-dim hover:text-cream'}`}>{o.label}</button>)}</div>}
  </Row>)}</div>)}
    <p className="text-xs leading-relaxed text-dim">You can also {TOUCH ? 'tap' : 'click'} these things directly in the scene.</p>
    <button onClick={() => { reset(); void e?.load(loc, true); }} className="mt-3 flex items-center gap-2 text-sm text-dim hover:text-cream"><RotateCcw size={15} strokeWidth={1.6} /> Reset this place</button></div>;
}
function SettingsPanel() {
  const p = useStore((s) => s.prefs), pref = useStore((s) => s.pref), set = useStore((s) => s.set); const Q: QualityId[] = ['low', 'medium', 'high', 'ultra'];
  return <div>
    <div className="mb-3"><div className="mb-2 text-sm">Graphics quality</div><div className="grid grid-cols-4 rounded-full bg-cream/8 p-1">{Q.map((q) => <button key={q} aria-pressed={p.quality === q} onClick={() => pref('quality', q)} className={`rounded-full py-1.5 text-sm capitalize transition-colors ${p.quality === q ? 'bg-ember text-ink' : 'text-cream/75 hover:text-cream'}`}>{q}</button>)}</div></div>
    <Row label="Lower resolution to keep it smooth"><Switch label="Adaptive resolution" on={p.adaptive} onChange={(v) => pref('adaptive', v)} /></Row>
    <Row label="Look sensitivity"><div className="w-40"><Slider label="Look sensitivity" min={0.4} max={2} step={0.05} value={p.sensitivity} onChange={(v) => pref('sensitivity', v)} /></div></Row>
    <Row label="Reduce motion"><Switch label="Reduce motion" on={p.reduceMotion} onChange={(v) => pref('reduceMotion', v)} /></Row>
    <Row label={p.autoHide ? `Hide controls after ${p.autoHide}s` : 'Keep controls visible'}><div className="w-40"><Slider label="Hide controls after" min={0} max={15} step={1} value={p.autoHide} onChange={(v) => pref('autoHide', v)} /></div></Row>
    <Row label="Show frame rate"><Switch label="Show frame rate" on={p.fps} onChange={(v) => pref('fps', v)} /></Row>
    <button onClick={() => set({ zen: true, panel: null })} className="mt-3 flex w-full items-center justify-center gap-2 rounded-full bg-cream/10 py-2.5 text-sm hover:bg-cream/16"><Eye size={16} strokeWidth={1.6} /> Enter Zen Mode</button>
    {TOUCH ? <p className="mt-3 text-xs leading-relaxed text-dim">Drag to look, pinch to zoom, double-tap an empty spot to recentre.</p> : <p className="mt-3 text-xs leading-relaxed text-dim"><kbd>Drag</kbd> to look, <kbd>scroll</kbd> to zoom, <kbd>double-click</kbd> to recentre. <kbd>H</kbd> hides the interface, <kbd>F</kbd> toggles fullscreen, <kbd>Esc</kbd> leaves the screen.</p>}
  </div>;
}
