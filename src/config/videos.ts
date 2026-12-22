/** Suggested videos: openly licensed Blender Studio films, lo-fi mixes and nature footage. Add your own here. */
export interface VideoPick { id: string; title: string; channel: string; mood: 'Music' | 'Nature' | 'Short film' }
export const VIDEOS: VideoPick[] = [
  { id: 'lTRiuFIWV54', title: 'Late night study session', channel: 'Lofi Girl', mood: 'Music' },
  { id: 'rUxyKA_-grg', title: 'Lo-fi beats to sleep to', channel: 'Lofi Girl', mood: 'Music' },
  { id: '4xDzrJKXOOY', title: 'Synthwave radio', channel: 'Lofi Girl', mood: 'Music' },
  { id: '1ZYbU82GVz4', title: 'Relaxing sleep music', channel: 'Soothing Relaxation', mood: 'Music' },
  { id: 'BHACKCNDMW8', title: 'Mountain lakes and rivers', channel: 'Nature Relaxation', mood: 'Nature' },
  { id: 'LXb3EKWsInQ', title: 'Costa Rica in 4K', channel: 'Jacob + Katie Schwarz', mood: 'Nature' },
  { id: 'WhWc3b3KhnY', title: 'Spring', channel: 'Blender Studio', mood: 'Short film' },
  { id: '_cMxraX_5RE', title: 'Sprite Fright', channel: 'Blender Studio', mood: 'Short film' },
  { id: 'aqz-KE-bpKQ', title: 'Big Buck Bunny', channel: 'Blender', mood: 'Short film' },
  { id: 'Y-rmzh0PI3c', title: 'Cosmos Laundromat', channel: 'Blender Studio', mood: 'Short film' },
  { id: 'eRsGyueVLvQ', title: 'Sintel', channel: 'Blender', mood: 'Short film' },
  { id: 'u9lj-c29dxI', title: 'Wing It!', channel: 'Blender Studio', mood: 'Short film' },
];
