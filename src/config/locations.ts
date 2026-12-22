export type WeatherId = 'clear' | 'lightRain' | 'heavyRain' | 'thunderstorm' | 'snow' | 'fog';
export type TimeId = 'morning' | 'afternoon' | 'golden' | 'night' | 'midnight';
export type LocationId = 'drive' | 'camping' | 'cabin' | 'train' | 'tokyo' | 'ocean';
export type SoundId = 'rain' | 'thunder' | 'wind' | 'fire' | 'forest' | 'ocean' | 'city' | 'engine' | 'train' | 'lofi';

export interface LocationDef {
  id: LocationId;
  name: string;
  short: string;
  blurb: string;
  device: string;
  accent: string;
  weathers: WeatherId[];
  defaults: { weather: WeatherId; time: TimeId };
  /** Starting mixer levels, 0..1. Missing = 0. Rain / thunder / wind follow the weather. */
  mix: Partial<Record<SoundId, number>>;
}

export const LOCATIONS: LocationDef[] = [
  { id: 'drive', name: 'Midnight Drive', short: 'Parked in the rain, city lights ahead', blurb: 'Passenger seat, rain on the glass, a glowing dashboard and nowhere to be.', device: 'Dashboard display', accent: '#ff9d5c',
    weathers: ['clear', 'lightRain', 'heavyRain', 'thunderstorm', 'snow', 'fog'], defaults: { weather: 'lightRain', time: 'midnight' }, mix: { rain: 0.6, city: 0.3, engine: 0.22 } },
  { id: 'camping', name: 'Rainy Camping', short: 'A dry tent in a wet forest', blurb: 'Sleeping bag, lantern light and hot coffee while the forest drinks.', device: 'Laptop', accent: '#e8b45f',
    weathers: ['clear', 'lightRain', 'heavyRain', 'thunderstorm', 'fog'], defaults: { weather: 'lightRain', time: 'night' }, mix: { rain: 0.6, forest: 0.4, wind: 0.15 } },
  { id: 'cabin', name: 'Mountain Cabin', short: 'Firelight, deep sofa, falling snow', blurb: 'A crackling hearth, wool blankets and a white world behind the window.', device: 'Television', accent: '#ff8a4c',
    weathers: ['clear', 'snow', 'fog', 'lightRain', 'heavyRain'], defaults: { weather: 'snow', time: 'night' }, mix: { fire: 0.6, wind: 0.25 } },
  { id: 'train', name: 'Night Train', short: 'City lights sliding past the window', blurb: 'A private compartment, a warm lamp and the long hush of the rails.', device: 'Tablet', accent: '#e9a86a',
    weathers: ['clear', 'lightRain', 'heavyRain', 'thunderstorm', 'snow', 'fog'], defaults: { weather: 'lightRain', time: 'night' }, mix: { train: 0.55, rain: 0.35 } },
  { id: 'tokyo', name: 'Tokyo Apartment', short: 'Neon and rain, thirty floors up', blurb: 'Plants, a made bed and a desk that looks out over an endless city.', device: 'Desktop monitor', accent: '#ff7fa8',
    weathers: ['clear', 'lightRain', 'heavyRain', 'thunderstorm', 'snow', 'fog'], defaults: { weather: 'lightRain', time: 'night' }, mix: { rain: 0.5, city: 0.4 } },
  { id: 'ocean', name: 'Ocean Retreat', short: 'Sunset, slow waves, moving curtains', blurb: 'An open villa on the sand with the tide coming in under a burning sky.', device: 'Projector screen', accent: '#ffb27a',
    weathers: ['clear', 'lightRain', 'heavyRain', 'thunderstorm', 'fog'], defaults: { weather: 'clear', time: 'golden' }, mix: { ocean: 0.65, wind: 0.2 } },
];
export const locationById = (id: LocationId) => LOCATIONS.find((l) => l.id === id)!;

export const WEATHERS: Record<WeatherId, { label: string; icon: string }> = {
  clear: { label: 'Clear', icon: 'Sun' }, lightRain: { label: 'Light Rain', icon: 'CloudDrizzle' }, heavyRain: { label: 'Heavy Rain', icon: 'CloudRain' },
  thunderstorm: { label: 'Thunderstorm', icon: 'CloudLightning' }, snow: { label: 'Snow', icon: 'Snowflake' }, fog: { label: 'Fog', icon: 'CloudFog' },
};
export const TIMES: Record<TimeId, { label: string; icon: string }> = {
  morning: { label: 'Morning', icon: 'Sunrise' }, afternoon: { label: 'Afternoon', icon: 'Sun' }, golden: { label: 'Golden Hour', icon: 'Sunset' },
  night: { label: 'Night', icon: 'Moon' }, midnight: { label: 'Midnight', icon: 'MoonStar' },
};
export const SOUNDS: Record<SoundId, { label: string; icon: string }> = {
  rain: { label: 'Rain', icon: 'CloudRain' }, thunder: { label: 'Thunder', icon: 'Zap' }, wind: { label: 'Wind', icon: 'Wind' }, fire: { label: 'Fireplace', icon: 'Flame' },
  forest: { label: 'Forest', icon: 'TreePine' }, ocean: { label: 'Ocean waves', icon: 'Waves' }, city: { label: 'City ambience', icon: 'Building2' },
  engine: { label: 'Car engine', icon: 'Car' }, train: { label: 'Train movement', icon: 'TrainFront' }, lofi: { label: 'Lo-fi music', icon: 'Music' },
};
/** Mixer levels the weather moves to when it changes. */
export const WEATHER_MIX: Record<WeatherId, { rain: number; thunder: number; wind: number }> = {
  clear: { rain: 0, thunder: 0, wind: 0.12 }, lightRain: { rain: 0.5, thunder: 0, wind: 0.12 }, heavyRain: { rain: 0.8, thunder: 0, wind: 0.3 },
  thunderstorm: { rain: 0.85, thunder: 0.75, wind: 0.45 }, snow: { rain: 0, thunder: 0, wind: 0.32 }, fog: { rain: 0, thunder: 0, wind: 0.1 },
};
