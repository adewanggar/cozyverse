import { useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Link2, LoaderCircle, Maximize, Pause, Play, TriangleAlert, Volume2, VolumeX } from 'lucide-react';
import { VIDEOS } from '../config/videos';
import { locationById } from '../config/locations';
import { engineRef } from '../engine/ref';
import { useStore } from '../store/useStore';
import { parseYouTube } from '../youtube/parse';
import { youtube } from '../youtube/YouTubeController';
import { fmt, Slider } from './bits';
import { usePlayer } from './usePlayer';

export function VideoPanel() {
  const p = usePlayer(), loc = useStore((s) => s.location)!, pref = useStore((s) => s.pref), yt = useStore((s) => s.prefs.ytVolume), master = useStore((s) => s.prefs.master), recent = useStore((s) => s.recent), add = useStore((s) => s.addRecent);
  const [url, setUrl] = useState(''), [bad, setBad] = useState(false), [seek, setSeek] = useState<number | null>(null);
  const play = (id: string, title: string, start = 0) => { setBad(false); add(id, title); void youtube.load(id, start); };
  const submit = (e: FormEvent) => { e.preventDefault(); const v = parseYouTube(url); if (!v) { setBad(true); return; } play(v.id, VIDEOS.find((x) => x.id === v.id)?.title ?? 'Your video', v.start); setUrl(''); };
  const started = ['playing', 'paused', 'buffering', 'ended', 'ready', 'blocked'].includes(p.status), playing = p.status === 'playing' || p.status === 'buffering';
  const mine = recent.filter((r) => !VIDEOS.some((v) => v.id === r.id)); const list = [...mine.map((r) => ({ ...r, channel: 'Added by you', mood: 'Recent' })), ...VIDEOS];
  return (
    <motion.aside aria-label="YouTube" className="glass scroll fixed z-30 flex flex-col gap-4 overflow-y-auto p-5 sheet:inset-x-0 sheet:bottom-0 sheet:h-[54%] sheet:rounded-t-3xl side:top-4 side:right-4 side:bottom-4 side:w-[360px] short:w-[300px] short:top-2 short:right-2 short:bottom-2 side:rounded-3xl" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 30 }} transition={{ duration: 0.5, delay: 0.25, ease: [0.2, 0.7, 0.2, 1] }}>
      <header className="flex items-center gap-3"><button aria-label="Back to the room" onClick={() => engineRef.current?.setFocus(false)} className="grid size-9 shrink-0 place-items-center rounded-full bg-cream/10 hover:bg-cream/18"><ArrowLeft size={17} /></button><div className="min-w-0"><h2 className="font-serif text-2xl leading-none">Watch</h2><p className="mt-1 truncate text-xs text-dim">{locationById(loc).device}</p></div></header>
      <form onSubmit={submit}><label htmlFor="yt-url" className="mb-1.5 block text-sm text-cream/85">Paste a YouTube link</label><div className={`flex items-center gap-2 rounded-2xl bg-black/30 pr-1.5 pl-3.5 ring-1 ${bad ? 'ring-[#ff8f7a]' : 'ring-cream/14 focus-within:ring-ember/70'}`}><Link2 size={16} className="shrink-0 text-dim" /><input id="yt-url" value={url} onChange={(e) => { setUrl(e.target.value); setBad(false); }} placeholder="youtube.com/watch, youtu.be, Shorts" autoComplete="off" spellCheck={false} aria-invalid={bad} className="h-11 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-dim/70" /><button type="submit" className="rounded-xl bg-ember px-3.5 py-2 text-sm font-medium text-ink hover:brightness-110">Play</button></div>
        {bad && <p role="alert" className="mt-2 text-sm text-[#ffab9b]">That doesn't look like a YouTube video link.</p>}</form>
      {p.error && <div role="alert" className="flex gap-3 rounded-2xl bg-[#5a231b]/55 p-3.5 text-sm leading-snug"><TriangleAlert size={18} className="mt-0.5 shrink-0 text-[#ffab9b]" /><div>{p.error}<div className="mt-2 flex gap-4"><button className="underline underline-offset-3" onClick={() => youtube.retry()}>Try again</button>{p.videoId && <a className="underline underline-offset-3" href={`https://www.youtube.com/watch?v=${p.videoId}`} target="_blank" rel="noreferrer">Open on YouTube</a>}</div></div></div>}
      {p.notice && <div role="status" className="rounded-2xl bg-cream/10 p-3.5 text-sm leading-snug">{p.notice}<div className="mt-2 flex gap-4"><button className="underline underline-offset-3" onClick={() => youtube.play()}>Play</button><button className="underline underline-offset-3" onClick={() => youtube.playMuted()}>Start muted</button></div></div>}
      {p.status === 'loading' && !p.notice && <p className="flex items-center gap-2 text-sm text-dim"><LoaderCircle size={16} className="animate-spin" /> Opening the player</p>}
      {started && <div className="rounded-2xl bg-black/25 p-3.5">
        <p className="mb-2 truncate text-sm">{p.title || 'YouTube video'}</p>
        {p.live ? <p className="mb-2 text-xs text-dim">Live stream</p> : <div className="mb-1"><Slider label="Seek" value={seek ?? p.time} max={Math.max(1, p.duration)} step={1} onChange={setSeek} onCommit={() => { if (seek !== null) { youtube.seek(seek); setSeek(null); } }} /><div className="flex justify-between text-xs text-dim tabular-nums"><span>{fmt(seek ?? p.time)}</span><span>{fmt(p.duration)}</span></div></div>}
        <div className="flex items-center gap-2.5"><button aria-label={playing ? 'Pause' : 'Play'} onClick={() => youtube.toggle()} className="grid size-10 shrink-0 place-items-center rounded-full bg-cream text-ink">{playing ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}</button><button aria-label={p.muted ? 'Unmute' : 'Mute'} onClick={() => youtube.setMuted(!p.muted)} className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-cream/10">{p.muted ? <VolumeX size={17} /> : <Volume2 size={17} />}</button><Slider label="Video volume" value={p.muted ? 0 : yt} max={100} step={1} onChange={(v) => pref('ytVolume', v)} /><button aria-label="Fullscreen video" onClick={() => youtube.fullscreen()} className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-cream/10"><Maximize size={16} /></button></div>
        <label className="mt-2 flex items-center gap-3 text-xs text-dim"><span className="shrink-0">Room ambience</span><Slider label="Room ambience" value={master} onChange={(v) => pref('master', v)} /></label></div>}
      <div><h3 className="mb-2 text-sm text-cream/85">Suggestions</h3><ul className="flex flex-col gap-1">{list.map((v) => <li key={v.id}><button onClick={() => play(v.id, v.title)} className={`flex w-full items-center gap-3 rounded-2xl p-1.5 text-left transition-colors ${p.videoId === v.id ? 'bg-cream/14' : 'hover:bg-cream/8'}`}><img src={`https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`} alt="" loading="lazy" className="aspect-video w-24 shrink-0 rounded-xl bg-black/40 object-cover" /><span className="min-w-0"><span className="block truncate text-sm">{v.title}</span><span className="block truncate text-xs text-dim">{v.channel}, {v.mood.toLowerCase()}</span></span></button></li>)}</ul></div>
    </motion.aside>
  );
}
