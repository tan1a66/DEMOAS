// La pared y el logo pintado (WebGL). Un solo triángulo a pantalla completa; se dibuja solo
// cuando algo cambia (scroll, pintura fresca secándose, luz que pasa), a 30 fps si está quieto.
import { header, VERT, FRAG } from './shaders.js';
import { plasterTexture, bristleTexture } from './textures.js';

const AGE_BINS = 1024;
const AGE_MAX = 8; // s: a partir de aquí la pintura ya está seca

export const createPaint = (canvas, { fields, mobile, wine, adaptive = true }) => {
  const opts = { antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false, powerPreference: 'high-performance' };
  let gl = canvas.getContext('webgl2', opts);
  const gl2 = !!gl;
  if (!gl) gl = canvas.getContext('webgl', opts) || canvas.getContext('experimental-webgl', opts);
  if (!gl) throw new Error('WebGL no disponible');
  if (!gl2 && !gl.getExtension('OES_standard_derivatives')) throw new Error('sin derivadas');

  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, header(gl2, 'v') + VERT));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, header(gl2, 'f') + FRAG));
  gl.bindAttribLocation(prog, 0, 'aPos');
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const U = {};
  const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const name = gl.getActiveUniform(prog, i).name;
    U[name] = gl.getUniformLocation(prog, name);
  }

  let unit = 0;
  // data: bytes RGBA (w×h) o una imagen / lienzo (entonces w y h se ignoran)
  const texture = (name, w, h, data, { filter = 'linear', mip = false, repeat = false } = {}) => {
    const u = unit++;
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + u);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    if (data && data.width !== undefined && !(data instanceof Uint8Array)) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, data);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    const f = filter === 'nearest' ? gl.NEAREST : gl.LINEAR;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
    if (mip) {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    } else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f);
    gl.uniform1i(U[name], u);
    return { tex, u };
  };

  const { arch, text } = fields;
  texture('uFieldA', ...arch.size, arch.field, { filter: 'nearest' });
  texture('uShapeA', ...arch.size, arch.shape, { mip: true });
  texture('uFieldT', ...text.size, text.field, { filter: 'nearest' });
  texture('uShapeT', ...text.size, text.shape, { mip: true });
  const pl = plasterTexture();
  texture('uPlaster', pl.w, pl.h, pl.data, { mip: true, repeat: true });
  const br = bristleTexture();
  texture('uBristle', br.w, br.h, br.data, { repeat: true, mip: true });
  const ageData = new Uint8Array(AGE_BINS * 4);
  const ageTex = texture('uAge', AGE_BINS, 1, ageData);
  gl.uniform4f(U.uRectA, ...arch.rect);
  gl.uniform2f(U.uUvA, ...arch.uv);
  gl.uniform4f(U.uRectT, ...text.rect);
  gl.uniform2f(U.uUvT, ...text.uv);
  gl.uniform3f(U.uWine, ...wine);
  gl.uniform1f(U.uAA, 0.00045);
  // la fachada llega después (se carga mientras se pinta el logo): hasta entonces, texturas vacías
  let facadeReady = false;
  const canFacade = gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) >= 9;
  const fInk = texture('uFacade', 1, 1, new Uint8Array(4));
  const fField = texture('uFacadeT', 1, 1, new Uint8Array([255, 255, 255, 255]));
  const upload = ({ tex, u }, img, mip) => {
    gl.activeTexture(gl.TEXTURE0 + u);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (mip) {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    } else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  };
  // ink: lienzo cuadrado potencia de 2 (para los mipmaps) · field: imagen del momento de cada píxel
  const setFacade = ({ ink, field, rect, signUv }) => {
    if (!canFacade) return false;
    upload(fInk, ink, true);
    upload(fField, field, false);
    gl.uniform4f(U.uFRect, ...rect);
    gl.uniform4f(U.uSignUv, ...signUv);
    facadeReady = true;
    dirty = true;
    return true;
  };

  // ——— Tamaño y calidad ———
  const dprCap = mobile ? 2 : 1.75;
  let quality = 1;
  let W = 0;
  let H = 0;
  let dpr = 1;
  const resize = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, dprCap) * quality);
    const pw = Math.round(w * dpr);
    const ph = Math.round(h * dpr);
    if (pw === W && ph === H) return;
    W = canvas.width = pw;
    H = canvas.height = ph;
    gl.viewport(0, 0, W, H);
    dirty = true;
  };

  // ——— Reloj de secado: cuándo llegó la pintura a cada tramo del recorrido ———
  const paintedAt = new Float64Array(AGE_BINS).fill(Infinity); // Infinity = aún sin pintar
  let drying = false;
  const updateAges = (brush, now) => {
    let changed = false;
    drying = false;
    for (let i = 0; i < AGE_BINS; i++) {
      const painted = (i + 0.5) / AGE_BINS <= brush;
      const was = paintedAt[i] !== Infinity;
      if (painted && !was) {
        paintedAt[i] = now;
        changed = true;
      } else if (!painted && was) {
        paintedAt[i] = Infinity;
        changed = true;
      }
      const age = paintedAt[i] === Infinity ? 0 : Math.min(AGE_MAX, now - paintedAt[i]);
      if (paintedAt[i] !== Infinity && age < AGE_MAX) drying = true;
      const b = Math.round((age / AGE_MAX) * 255);
      if (ageData[i * 4] !== b) {
        ageData[i * 4] = b;
        changed = true;
      }
    }
    if (changed) {
      gl.activeTexture(gl.TEXTURE0 + ageTex.u);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, AGE_BINS, 1, gl.RGBA, gl.UNSIGNED_BYTE, ageData);
    }
  };
  // todo seco ya (versión estática / saltar la intro)
  const dryAll = (brush) => {
    for (let i = 0; i < AGE_BINS; i++) {
      const painted = (i + 0.5) / AGE_BINS <= brush;
      paintedAt[i] = painted ? -1e6 : Infinity;
    }
    dirty = true;
  };

  // ——— Estado que llega desde la línea de tiempo ———
  const state = { brush: 0, focusX: 0, focusY: 0, scale: 1, centerX: 0, centerY: 0, fade: 0, visible: true, paper: 0, signMix: 0, draw: 0, facadeOn: 1, svgOver: 0 };
  let dirty = true;
  let last = 0;
  let lastKey = '';
  const frameTimes = [];

  const render = (time) => {
    const now = time;
    const key = `${state.brush.toFixed(5)}|${state.focusX.toFixed(2)}|${state.focusY.toFixed(2)}|${state.scale.toFixed(5)}|${state.fade.toFixed(3)}|${state.centerX}|${state.centerY}|${state.paper.toFixed(4)}|${state.signMix.toFixed(4)}|${state.draw.toFixed(5)}|${state.facadeOn}|${state.svgOver.toFixed(3)}|${facadeReady}`;
    const moving = key !== lastKey;
    // quieto: la luz se mueve igual, pero basta con 30 fps; sobre el papel ya no hay luz que mover
    const still = state.paper >= 1 && !drying;
    if (!dirty && !moving && (still || (!drying && now - last < 1 / 30))) return;
    if (!state.visible) return;
    lastKey = key;
    dirty = false;
    if (last && now - last < 0.25) {
      frameTimes.push(now - last);
      if (frameTimes.length > 50) frameTimes.shift();
    }
    last = now;
    updateAges(state.brush, now);

    const a = 2.32 + 0.22 * Math.sin(now * 0.16) + (state.brush - 0.5) * 0.35;
    gl.uniform3f(U.uLight, Math.cos(a), Math.sin(a), 0.36);
    gl.uniform1f(U.uEnv, 0.55 * Math.sin(now * 0.27) + (state.brush - 0.5) * 0.7);
    gl.uniform2f(U.uPoolPos, 0.3 + 0.08 * Math.sin(now * 0.07), 0.78);
    gl.uniform1f(U.uPool, 0.14);
    gl.uniform2f(U.uRes, W, H);
    gl.uniform1f(U.uDpr, dpr);
    gl.uniform2f(U.uCenter, state.centerX, state.centerY);
    gl.uniform2f(U.uFocus, state.focusX, state.focusY);
    gl.uniform1f(U.uScale, state.scale);
    gl.uniform1f(U.uBrush, state.brush);
    gl.uniform1f(U.uTime, now);
    gl.uniform1f(U.uFade, state.fade);
    gl.uniform1f(U.uPaper, state.paper);
    gl.uniform1f(U.uSignMix, state.signMix);
    gl.uniform1f(U.uDraw, state.draw);
    gl.uniform1f(U.uFacadeOn, facadeReady ? state.facadeOn : 0);
    if (U.uSvgOver) gl.uniform1f(U.uSvgOver, state.svgOver);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  // Si el teléfono no llega, se baja la resolución (una vez por segundo como mucho)
  let lastAdapt = 0;
  const adapt = (now) => {
    if (!adaptive || frameTimes.length < 40 || now - lastAdapt < 1) return;
    const avg = frameTimes.reduce((x, y) => x + y, 0) / frameTimes.length;
    if (avg > 1 / 42 && quality > 0.6) {
      quality *= 0.85;
      lastAdapt = now;
      frameTimes.length = 0;
      resize();
    }
  };

  let lost = false;
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    lost = true;
  });

  resize();
  return {
    state,
    resize,
    dryAll,
    setFacade,
    get lost() {
      return lost;
    },
    frame(time) {
      if (lost) return;
      render(time);
      adapt(time);
    },
    renderNow(time) {
      dirty = true;
      render(time);
    },
    info: () => ({ gl2, dpr, quality, W, H }),
  };
};
