import type { ReactNode } from 'react';
export function Slider({ value, min = 0, max = 1, step = 0.01, onChange, label, onCommit }: { value: number; min?: number; max?: number; step?: number; onChange: (v: number) => void; label: string; onCommit?: () => void }) {
  const p = max > min ? ((value - min) / (max - min)) * 100 : 0;
  return <input type="range" className="slider" aria-label={label} min={min} max={max} step={step} value={value} style={{ ['--p' as string]: `${p}%` }} onChange={(e) => onChange(Number(e.target.value))} onPointerUp={onCommit} onKeyUp={onCommit} />;
}
export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={`relative h-6 w-10.5 shrink-0 rounded-full transition-colors ${on ? 'bg-ember' : 'bg-cream/18'}`}><span className={`absolute top-0.75 left-0.75 size-4.5 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-4.5' : ''}`} /></button>;
}
export function Row({ icon, label, children }: { icon?: ReactNode; label: string; children: ReactNode }) {
  return <div className="flex min-h-10 items-center gap-3 text-sm">{icon && <span className="text-dim">{icon}</span>}<span className="min-w-0 flex-1">{label}</span>{children}</div>;
}
export const fmt = (s: number) => { if (!Number.isFinite(s) || s < 0) s = 0; const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = Math.floor(s % 60); return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(x).padStart(2, '0')}`; };
export function toggleFullscreen(): boolean {
  const d = document as Document & { webkitExitFullscreen?: () => void; webkitFullscreenElement?: Element }; const e = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
  if (d.fullscreenElement ?? d.webkitFullscreenElement) { void (d.exitFullscreen?.() ?? d.webkitExitFullscreen?.()); return true; } if (e.requestFullscreen) { e.requestFullscreen().catch(() => {}); return true; } if (e.webkitRequestFullscreen) { e.webkitRequestFullscreen(); return true; } return false;
}
