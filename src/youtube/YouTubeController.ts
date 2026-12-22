import { SCREEN_PX } from './size';

export type PlayerStatus = 'idle' | 'loading' | 'ready' | 'playing' | 'paused' | 'buffering' | 'ended' | 'blocked' | 'error';
export interface PlayerState { status: PlayerStatus; videoId: string | null; title: string; time: number; duration: number; volume: number; muted: boolean; live: boolean; error: string | null; notice: string | null }
interface YTPlayer {
  playVideo(): void; pauseVideo(): void; seekTo(s: number, allow: boolean): void; setVolume(v: number): void; mute(): void; unMute(): void; isMuted(): boolean; getCurrentTime(): number; getDuration(): number; getPlayerState(): number;
  loadVideoById(o: { videoId: string; startSeconds?: number }): void; getVideoData(): { title?: string; isLive?: boolean } | undefined; getIframe(): HTMLIFrameElement; destroy(): void;
}
declare global { interface Window { YT?: { Player: new (el: HTMLElement, o: any) => YTPlayer; ready?: (f: () => void) => void }; onYouTubeIframeAPIReady?: () => void } }

export const YT_ERRORS: Record<number, string> = {
  2: 'That link does not point to a valid video. Check the address and try again.', 5: 'YouTube could not play this video in the embedded player. Try another one.', 100: 'This video was removed or is private.',
  101: 'The owner of this video does not allow it to be played outside YouTube. Pick another video.', 150: 'The owner of this video does not allow it to be played outside YouTube. Pick another video.', 153: 'YouTube could not verify this page. Open Cozyverse over http(s), not from a local file, and allow the referrer.',
};
const API = 'https://www.youtube.com/iframe_api';

/** Owns the single official YouTube player used by every location. The iframe is created once and never re-parented. */
export class YouTubeController {
  /** Element handed to the CSS3D layer. Contains the standby face and, once used, the official iframe. */
  readonly element = document.createElement('div'); readonly standby = document.createElement('div'); private host = document.createElement('div');
  state: PlayerState = { status: 'idle', videoId: null, title: '', time: 0, duration: 0, volume: 60, muted: false, live: false, error: null, notice: null };
  private player: YTPlayer | null = null; private ready = false; private api: Promise<void> | null = null; private poll = 0; private guard = 0; private subs = new Set<(s: PlayerState) => void>(); private want: { id: string; start: number } | null = null;

  constructor() { this.element.className = 'cozy-screen'; this.standby.className = 'cozy-standby'; this.host.className = 'cozy-player'; this.element.append(this.host, this.standby); }
  subscribe(f: (s: PlayerState) => void) { this.subs.add(f); f(this.state); return () => { this.subs.delete(f); }; }
  private set(p: Partial<PlayerState>) { this.state = { ...this.state, ...p }; this.element.dataset.status = this.state.status; this.element.dataset.has = this.state.videoId && this.state.status !== 'error' ? '1' : '0'; this.subs.forEach((f) => f(this.state)); }

  private loadApi(): Promise<void> {
    if (window.YT?.Player) return Promise.resolve();
    this.api ??= new Promise<void>((res, rej) => {
      const fail = () => { clearTimeout(to); this.api = null; tag.remove(); rej(new Error('YouTube could not be reached. Check your connection, or whether a firewall, DNS filter or ad blocker is blocking www.youtube.com.')); };
      const to = window.setTimeout(fail, 12000); const prev = window.onYouTubeIframeAPIReady; window.onYouTubeIframeAPIReady = () => { clearTimeout(to); prev?.(); res(); };
      const tag = document.createElement('script'); tag.src = API; tag.async = true; tag.onerror = fail; document.head.append(tag);
    });
    return this.api;
  }
  /** Load and start a video. Call from a click so the browser allows sound. */
  async load(id: string, start = 0) {
    this.want = { id, start }; this.set({ status: 'loading', videoId: id, title: '', time: start, duration: 0, error: null, notice: null, live: false });
    try { await this.loadApi(); } catch (e) { this.set({ status: 'error', error: (e as Error).message }); return; }
    if (this.want?.id !== id) return;
    if (this.player && this.ready) { this.player.loadVideoById({ videoId: id, startSeconds: start }); this.watchAutoplay(); return; }
    if (this.player) return; // still booting: onReady picks up `want`
    const slot = document.createElement('div'); this.host.append(slot);
    this.player = new window.YT!.Player(slot, {
      width: SCREEN_PX.w, height: SCREEN_PX.h, videoId: id, playerVars: { autoplay: 1, controls: 1, rel: 0, playsinline: 1, enablejsapi: 1, fs: 1, start: Math.floor(start) || undefined, origin: location.origin },
      events: {
        onReady: () => { this.ready = true; const f = this.player!.getIframe(); f.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture; fullscreen'); f.setAttribute('allowfullscreen', ''); f.title = 'YouTube video player'; this.applyVolume(); if (this.want && this.want.id !== id) this.player!.loadVideoById({ videoId: this.want.id, startSeconds: this.want.start }); else this.player!.playVideo(); this.watchAutoplay(); this.startPoll(); },
        onStateChange: (e: { data: number }) => this.onState(e.data), onError: (e: { data: number }) => { clearTimeout(this.guard); this.set({ status: 'error', error: YT_ERRORS[e.data] ?? `YouTube reported an error (${e.data}). Try another video.` }); },
        onAutoplayBlocked: () => this.blocked(),
      },
    });
  }
  private blocked() { clearTimeout(this.guard); this.set({ status: 'blocked', notice: 'Your browser paused autoplay. Press play on the screen, or start muted.' }); }
  private watchAutoplay() { clearTimeout(this.guard); this.guard = window.setTimeout(() => { const s = this.player?.getPlayerState?.(); if (this.state.status !== 'error' && (s === -1 || s === 5 || s === undefined)) this.blocked(); }, 5000); }
  private onState(s: number) {
    const m: Record<number, PlayerStatus> = { 0: 'ended', 1: 'playing', 2: 'paused', 3: 'buffering' }; const st = m[s]; if (!st) return; if (s === 1 || s === 3) clearTimeout(this.guard); if (s === 1) this.applyVolume();
    const d = this.player?.getVideoData?.(); this.set({ status: st, title: d?.title || this.state.title, live: !!d?.isLive, duration: this.player?.getDuration?.() ?? 0, error: null, notice: st === 'playing' ? null : this.state.notice });
  }
  private startPoll() { clearInterval(this.poll); this.poll = window.setInterval(() => { if (!this.player || !this.ready || !['playing', 'paused', 'buffering'].includes(this.state.status)) return; const time = this.player.getCurrentTime(), duration = this.player.getDuration(); if (Math.abs(time - this.state.time) > 0.2 || duration !== this.state.duration) this.set({ time, duration }); }, 500); }
  private applyVolume() { if (!this.player || !this.ready) return; this.player.setVolume(this.state.volume); if (this.state.muted) this.player.mute(); else this.player.unMute(); }
  play() { this.player?.playVideo(); } pause() { this.player?.pauseVideo(); }
  toggle() { if (this.state.status === 'playing' || this.state.status === 'buffering') this.pause(); else this.play(); }
  playMuted() { this.setMuted(true); this.player?.playVideo(); this.set({ notice: null }); }
  seek(s: number) { this.player?.seekTo(s, true); this.set({ time: s }); }
  setVolume(v: number) { this.set({ volume: v, muted: v === 0 }); this.applyVolume(); }
  setMuted(m: boolean) { this.set({ muted: m }); this.applyVolume(); }
  retry() { if (this.state.videoId) void this.load(this.state.videoId, this.want?.start ?? 0); }
  get iframe(): HTMLIFrameElement | null { return this.host.querySelector('iframe'); }
  fullscreen() { const f = this.iframe as (HTMLIFrameElement & { webkitRequestFullscreen?: () => void }) | null; if (!f) return false; if (f.requestFullscreen) void f.requestFullscreen().catch(() => {}); else f.webkitRequestFullscreen?.(); return true; }
}
export const youtube = new YouTubeController();
