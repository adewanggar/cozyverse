/** Phones get a smaller player: the iframe is scaled to fit the screen, so fewer CSS pixels means bigger YouTube buttons. */
export const PHONE = Math.min(screen.width, screen.height) < 600;
export const TOUCH = matchMedia('(pointer: coarse)').matches;
export const SCREEN_PX = PHONE ? { w: 480, h: 270 } : { w: 960, h: 540 };
