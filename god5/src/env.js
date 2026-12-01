// Capacità del dispositivo, decise una volta all'avvio.
import { QUALITY } from './config.js';

const mq = (q) => window.matchMedia(q).matches;

function detectWebGL() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

const params = new URLSearchParams(location.search);

export const env = {
  reducedMotion: mq('(prefers-reduced-motion: reduce)') || params.has('reduced'),
  touch: mq('(hover: none)') || mq('(pointer: coarse)'),
  mobile: mq('(max-width: 760px)') || (mq('(pointer: coarse)') && Math.min(screen.width, screen.height) < 820),
  webgl: !params.has('nogl') && detectWebGL(),
  debug: params.has('debug'),
};
env.quality = env.mobile ? QUALITY.mobile : QUALITY.desktop;
// effetti 3D solo se c'è WebGL e il movimento è gradito
env.gl = env.webgl && !env.reducedMotion;
