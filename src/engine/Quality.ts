export type QualityId = 'low' | 'medium' | 'high' | 'ultra';
export interface QualitySpec {
  dpr: number; msaa: number; shadow: number; ao: boolean; bloom: boolean; extScale: number;
  particles: number; reflection: number; env: number; aniso: number; bokehTaps: number; detail: number;
  /** Phone tier: simplified models, half-size textures, constant roughness, no clearcoat layers. */
  lite: boolean;
}
export const QUALITY: Record<QualityId, QualitySpec> = {
  low: { dpr: 1, msaa: 2, shadow: 0, ao: false, bloom: true, extScale: 0.7, particles: 0.35, reflection: 0.25, env: 64, aniso: 2, bokehTaps: 6, detail: 0, lite: true },
  medium: { dpr: 1.25, msaa: 2, shadow: 1024, ao: false, bloom: true, extScale: 0.8, particles: 0.6, reflection: 0.35, env: 128, aniso: 4, bokehTaps: 10, detail: 1, lite: true },
  high: { dpr: 1.5, msaa: 4, shadow: 2048, ao: true, bloom: true, extScale: 1, particles: 1, reflection: 0.5, env: 128, aniso: 8, bokehTaps: 16, detail: 2, lite: false },
  ultra: { dpr: 2, msaa: 4, shadow: 4096, ao: true, bloom: true, extScale: 1, particles: 1.6, reflection: 0.75, env: 256, aniso: 16, bokehTaps: 24, detail: 3, lite: false },
};

export const isMobile = () => /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 900);

/** Best first guess from the GPU string, core count and device type. */
export function detectQuality(): QualityId {
  const mobile = isMobile();
  let gpu = '';
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (gl) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch { /* fall through to the safe default */ }
  if (/SwiftShader|llvmpipe|Basic Render/i.test(gpu)) return 'low';
  if (mobile) return 'low'; // smooth and cool first; Medium stays available in Settings
  if (/RTX|RX [67]\d{3}|Apple M[2-9]|Apple M\d+ (Pro|Max)/i.test(gpu)) return 'high';
  if (/GTX 1[06]|GTX 9|RX 5|Apple/i.test(gpu)) return 'high';
  if (/Intel/i.test(gpu)) return /Arc|Iris/i.test(gpu) ? 'medium' : 'low';
  return navigator.hardwareConcurrency >= 8 ? 'medium' : 'low';
}
