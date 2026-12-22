export interface ParsedVideo { id: string; start: number; list?: string }
const ID = /^[A-Za-z0-9_-]{11}$/;
const HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com']);

/** "90", "90s", "1m30s", "1h2m3s" -> seconds */
export function parseTime(t: string | null): number {
  if (!t) return 0; if (/^\d+s?$/.test(t)) return parseInt(t, 10);
  const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(t); return m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : 0;
}

/** Accepts watch, youtu.be, shorts, live, embed links or a bare 11-character id. */
export function parseYouTube(input: string): ParsedVideo | null {
  const s = input.trim(); if (!s) return null; if (ID.test(s)) return { id: s, start: 0 };
  let u: URL; try { u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`); } catch { return null; }
  const host = u.hostname.toLowerCase(); const seg = u.pathname.split('/').filter(Boolean); let id: string | null | undefined;
  if (host === 'youtu.be' || host === 'www.youtu.be') id = seg[0];
  else if (HOSTS.has(host)) id = u.pathname === '/watch' ? u.searchParams.get('v') : ['shorts', 'embed', 'live', 'v'].includes(seg[0]) ? seg[1] : null;
  if (!id || !ID.test(id)) return null;
  return { id, start: parseTime(u.searchParams.get('t') ?? u.searchParams.get('start')), list: u.searchParams.get('list') ?? undefined };
}
