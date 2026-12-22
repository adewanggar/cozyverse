import { Color, Vector3, MathUtils } from 'three';
import type { TimeId, WeatherId } from '../config/locations';

const NUM = ['sunIntensity', 'hemiIntensity', 'fogDensity', 'cloud', 'stars', 'city', 'rain', 'snow', 'storm', 'wind', 'wet', 'day', 'glow'] as const;
const COL = ['zenith', 'horizon', 'sunColor', 'hemiSky', 'hemiGround', 'fogColor', 'cloudColor'] as const;
type Num = (typeof NUM)[number];
type Col = (typeof COL)[number];
export type AtmosphereValues = Record<Num, number> & Record<Col, Color> & { sunDir: Vector3 };

interface TimeRow { z: string; h: string; sun: string; si: number; el: number; az: number; hs: string; hg: string; hi: number; city: number; stars: number; day: number; glow: number }
/** az is measured from the direction each location calls "ahead" (degrees, + = right). */
const TIME: Record<TimeId, TimeRow> = {
  morning: { z: '#4f86bf', h: '#f2cfae', sun: '#ffd3a0', si: 2.6, el: 17, az: -38, hs: '#a9c6e6', hg: '#6d5a48', hi: 0.8, city: 0.12, stars: 0, day: 0.85, glow: 0.6 },
  afternoon: { z: '#2f74c4', h: '#b9d6ea', sun: '#fff0d8', si: 3.6, el: 46, az: 32, hs: '#b5d2f0', hg: '#7a6a55', hi: 1.05, city: 0.03, stars: 0, day: 1, glow: 0.25 },
  golden: { z: '#41578c', h: '#ff9450', sun: '#ff8a3e', si: 3.2, el: 7.5, az: 10, hs: '#c08f9c', hg: '#5e3a2c', hi: 0.55, city: 0.45, stars: 0.05, day: 0.55, glow: 1 },
  night: { z: '#0a1840', h: '#2a3f73', sun: '#8fb0ff', si: 0.55, el: 32, az: -24, hs: '#3a5fb0', hg: '#141a28', hi: 0.42, city: 1, stars: 0.7, day: 0.04, glow: 0.12 },
  midnight: { z: '#050b20', h: '#16264f', sun: '#7f9ff5', si: 0.42, el: 50, az: 20, hs: '#2f4f9c', hg: '#0d1220', hi: 0.32, city: 0.85, stars: 1, day: 0, glow: 0.08 },
};
interface WeatherRow { cloud: number; sun: number; grey: number; dim: number; fog: number; rain: number; snow: number; storm: number; wind: number; wet: number }
const WEATHER: Record<WeatherId, WeatherRow> = {
  clear: { cloud: 0.28, sun: 1, grey: 0, dim: 1, fog: 0.0011, rain: 0, snow: 0, storm: 0, wind: 0.3, wet: 0.12 },
  lightRain: { cloud: 0.8, sun: 0.22, grey: 0.62, dim: 0.72, fog: 0.0042, rain: 0.42, snow: 0, storm: 0, wind: 0.35, wet: 0.85 },
  heavyRain: { cloud: 1, sun: 0.07, grey: 0.82, dim: 0.52, fog: 0.0085, rain: 1, snow: 0, storm: 0, wind: 0.65, wet: 1 },
  thunderstorm: { cloud: 1, sun: 0.04, grey: 0.88, dim: 0.4, fog: 0.0085, rain: 1, snow: 0, storm: 1, wind: 1, wet: 1 },
  snow: { cloud: 0.85, sun: 0.3, grey: 0.6, dim: 0.95, fog: 0.007, rain: 0, snow: 1, storm: 0, wind: 0.4, wet: 0.25 },
  fog: { cloud: 0.7, sun: 0.28, grey: 0.72, dim: 0.85, fog: 0.032, rain: 0, snow: 0, storm: 0, wind: 0.12, wet: 0.45 },
};

export function computeAtmosphere(time: TimeId, weather: WeatherId, azimuth = 0, forwardYaw = 0): AtmosphereValues {
  const t = TIME[time], w = WEATHER[weather];
  const grey = new Color().lerpColors(new Color('#121b2e'), new Color(weather === 'snow' ? '#c3cdd9' : '#8f9aa8'), Math.pow(t.day, 0.75));
  if (time === 'golden') grey.lerp(new Color('#b98a72'), 0.35);
  const sky = (hex: string, k: number) => new Color(hex).lerp(grey, w.grey * k).multiplyScalar(w.dim);
  const az = MathUtils.degToRad(t.az + azimuth) - forwardYaw, el = MathUtils.degToRad(t.el);
  const horizon = sky(t.h, 0.9);
  const fogColor = horizon.clone().lerp(sky(t.z, 1), 0.22);
  return {
    zenith: sky(t.z, 1), horizon, sunColor: new Color(t.sun), hemiSky: sky(t.hs, 0.7), hemiGround: new Color(t.hg), fogColor,
    cloudColor: new Color(t.h).lerp(grey, 0.35 + w.grey * 0.6).multiplyScalar(w.dim),
    sunIntensity: t.si * w.sun, hemiIntensity: t.hi * (0.75 + 0.25 * w.dim), fogDensity: w.fog, cloud: w.cloud, stars: t.stars * (1 - w.cloud) * 1.3, city: Math.min(1, t.city + (1 - w.dim) * 0.45 * t.day),
    rain: w.rain, snow: w.snow, storm: w.storm, wind: w.wind, wet: w.wet, day: t.day * w.dim, glow: t.glow * (1 - w.cloud * 0.72),
    sunDir: new Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)),
  };
}

/** Holds the live, smoothly interpolated sky/light/weather state every system reads from. */
export class Atmosphere {
  v: AtmosphereValues;
  private target: AtmosphereValues;
  /** 0..1 lightning flash, and the direction it came from. */
  flash = 0;
  flashDir = new Vector3(0, 0.4, -1);
  onLightning?: (distance: number) => void;
  /** Multiplier from the in-scene "rain intensity" control. */
  rainScale = 1;
  /** True while values are still moving (environment maps need refreshing). */
  changing = true;
  private rate = 1.4;
  private nextStrike = 5;
  private pulses: { at: number; power: number }[] = [];
  private clock = 0;

  private azimuth: number;
  private forwardYaw: number;

  constructor(time: TimeId, weather: WeatherId, azimuth: number, forwardYaw: number) {
    this.azimuth = azimuth; this.forwardYaw = forwardYaw;
    this.v = computeAtmosphere(time, weather, azimuth, forwardYaw);
    this.target = computeAtmosphere(time, weather, azimuth, forwardYaw);
  }
  set(time: TimeId, weather: WeatherId) { this.target = computeAtmosphere(time, weather, this.azimuth, this.forwardYaw); this.changing = true; }
  get rain() { return Math.min(1.6, this.v.rain * this.rainScale); }

  update(dt: number) {
    const k = 1 - Math.exp(-dt * this.rate); let delta = 0;
    for (const n of NUM) { const d = this.target[n] - this.v[n]; delta = Math.max(delta, Math.abs(d)); this.v[n] += d * k; }
    for (const c of COL) { this.v[c].lerp(this.target[c], k); delta = Math.max(delta, Math.abs(this.v[c].r - this.target[c].r), Math.abs(this.v[c].b - this.target[c].b)); }
    this.v.sunDir.lerp(this.target.sunDir, k).normalize(); delta = Math.max(delta, this.v.sunDir.distanceTo(this.target.sunDir));
    this.changing = delta > 0.004;
    // lightning: a soft double or triple pulse, never a hard strobe
    this.clock += dt;
    if (this.v.storm > 0.5 && this.clock > this.nextStrike) {
      const far = Math.random(); let at = this.clock;
      for (let i = 0; i < 2 + Math.round(Math.random()); i++) { this.pulses.push({ at, power: (0.35 + 0.5 * Math.random()) * (1 - far * 0.6) }); at += 0.12 + Math.random() * 0.2; }
      const a = (Math.random() - 0.5) * 2.2 - this.forwardYaw; this.flashDir.set(Math.sin(a), 0.35, -Math.cos(a)).normalize();
      this.onLightning?.(far); this.nextStrike = this.clock + 7 + Math.random() * 16;
    }
    let f = 0;
    this.pulses = this.pulses.filter((p) => this.clock - p.at < 1.4);
    for (const p of this.pulses) { const a = this.clock - p.at; if (a > 0) f += p.power * Math.min(1, a / 0.045) * Math.exp(-a * 5.5); }
    this.flash = Math.min(1, f) * this.v.storm;
  }
}
