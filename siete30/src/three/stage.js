import * as THREE from 'three';
import { createMaterials, createStudioEnv } from './materials.js';
import { TOOL_BUILDERS } from './tools.js';
import { buildTracks, evalTrack, lerpPose, ease, TOOL_SIZE, IDS_DESKTOP, IDS_MOBILE, CUT_Z, CUT_S } from './choreo.js';

// Capa 3D única (un solo contexto WebGL) fija sobre la página.
// Cada herramienta sigue su pista ligada al scroll (choreo.js); encima se suman: flotación propia,
// desplazamiento con muelle críticamente amortiguado al acercar el cursor (sin rebote) e
// inclinación hacia él. En escritorio: profundidad de campo + bloom suave en el oro.

const FOV = 30;
const CAM_Z = 12;
const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
const CUT_RZ = THREE.MathUtils.degToRad(62) - Math.PI / 2; // hojas apuntando en la dirección del corte

const VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

// Paso de brillo: solo lo que supera el umbral (los destellos del oro) alimenta el bloom
const BRIGHT = /* glsl */ `
uniform sampler2D tColor;
uniform vec2 texel;
uniform float threshold;
varying vec2 vUv;
vec3 tap(vec2 o) { return texture2D(tColor, vUv + o * texel).rgb; }
void main() {
  vec3 c = (tap(vec2(-1.0)) + tap(vec2(1.0, -1.0)) + tap(vec2(-1.0, 1.0)) + tap(vec2(1.0))) * 0.25;
  float l = max(c.r, max(c.g, c.b));
  float k = smoothstep(threshold, threshold + 0.6, l);
  gl_FragColor = vec4(c * k, 1.0);
}
`;
// Filtro dual (Kawase): bajar y subir de resolución da un halo amplio y barato
const DOWN = /* glsl */ `
uniform sampler2D tSrc;
uniform vec2 texel;
varying vec2 vUv;
void main() {
  vec3 s = texture2D(tSrc, vUv).rgb * 4.0;
  s += texture2D(tSrc, vUv + vec2(-1.0, -1.0) * texel).rgb;
  s += texture2D(tSrc, vUv + vec2(1.0, -1.0) * texel).rgb;
  s += texture2D(tSrc, vUv + vec2(-1.0, 1.0) * texel).rgb;
  s += texture2D(tSrc, vUv + vec2(1.0, 1.0) * texel).rgb;
  gl_FragColor = vec4(s / 8.0, 1.0);
}
`;
const UP = /* glsl */ `
uniform sampler2D tSrc;
uniform vec2 texel;
varying vec2 vUv;
void main() {
  vec3 s = vec3(0.0);
  s += texture2D(tSrc, vUv + vec2(-2.0, 0.0) * texel).rgb;
  s += texture2D(tSrc, vUv + vec2(2.0, 0.0) * texel).rgb;
  s += texture2D(tSrc, vUv + vec2(0.0, -2.0) * texel).rgb;
  s += texture2D(tSrc, vUv + vec2(0.0, 2.0) * texel).rgb;
  s += texture2D(tSrc, vUv + vec2(-1.0, 1.0) * texel).rgb * 2.0;
  s += texture2D(tSrc, vUv + vec2(1.0, 1.0) * texel).rgb * 2.0;
  s += texture2D(tSrc, vUv + vec2(-1.0, -1.0) * texel).rgb * 2.0;
  s += texture2D(tSrc, vUv + vec2(1.0, -1.0) * texel).rgb * 2.0;
  gl_FragColor = vec4(s / 12.0, 1.0);
}
`;
// Composición: profundidad de campo (por discos) + bloom, con alfa premultiplicado sobre la página
const COMPOSITE = /* glsl */ `
#include <packing>
uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform sampler2D tBloom;
uniform vec2 texel;
uniform float near;
uniform float far;
uniform float focus;
uniform float aperture;
uniform float maxBlur;
uniform float bloom;
uniform float useDof;
varying vec2 vUv;

float viewDist(vec2 uv) {
  float d = texture2D(tDepth, uv).x;
  if (d >= 0.99999) return far;
  return -perspectiveDepthToViewZ(d, near, far);
}
float blurSize(float dist) {
  if (dist >= far) return maxBlur;
  return clamp(abs(dist - focus) * aperture, 0.0, maxBlur);
}
void main() {
  vec4 acc = texture2D(tColor, vUv);
  if (useDof > 0.5) {
    float cd = viewDist(vUv);
    float cs = blurSize(cd);
    float tot = 1.0;
    float radius = 0.6;
    float ang = 0.0;
    for (int i = 0; i < 40; i++) {
      if (radius >= maxBlur) break;
      vec2 tc = vUv + vec2(cos(ang), sin(ang)) * texel * radius;
      vec4 sc = texture2D(tColor, tc);
      float sd = viewDist(tc);
      float ss = blurSize(sd);
      if (sd > cd) ss = clamp(ss, 0.0, cs * 2.0);
      float m = smoothstep(radius - 0.5, radius + 0.5, ss);
      acc += mix(acc / tot, sc, m);
      tot += 1.0;
      ang += 2.39996323;
      radius += 1.15 / radius;
    }
    acc /= tot;
  }
  vec3 b = texture2D(tBloom, vUv).rgb * bloom;
  vec3 lin = acc.rgb + b;
  float a = clamp(acc.a + dot(b, vec3(0.3, 0.59, 0.11)) * 1.4, 0.0, 1.0);
  vec3 col = a > 0.0001 ? lin / a : vec3(0.0);
  col = toneMapping(col);
  vec4 o = linearToOutputTexel(vec4(col, 1.0));
  gl_FragColor = vec4(o.rgb * a, a);
}
`;

const damp = (a, b, lambda, dt) => a + (b - a) * (1 - Math.exp(-lambda * dt));
const clamp = THREE.MathUtils.clamp;

export const createStage = async ({ canvas, mobile, reduced }) => {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    premultipliedAlpha: true,
    powerPreference: 'high-performance',
    stencil: false,
  });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.transmissionResolutionScale = 0.5;

  const scene = new THREE.Scene();
  scene.environment = createStudioEnv(renderer);
  scene.environmentIntensity = 1;
  scene.environmentRotation = new THREE.Euler(0, 0.4, 0);

  const key = new THREE.DirectionalLight('#ffe6c4', 2.1);
  key.position.set(-4, 6, 7);
  const rim = new THREE.DirectionalLight('#e8cb8e', 2.4);
  rim.position.set(6, 2.5, -5);
  const under = new THREE.DirectionalLight('#c98a8e', 0.5);
  under.position.set(-3, -6, 2);
  scene.add(key, rim, under);

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 60);
  camera.position.set(0, 0, CAM_Z);

  const M = createMaterials({ mobile });
  const ids = mobile ? IDS_MOBILE : IDS_DESKTOP;

  const tools = ids.map((id, i) => {
    const built = TOOL_BUILDERS[id](M, { mobile });
    const root = new THREE.Group();
    const base = TOOL_SIZE[id] / built.length;
    built.group.scale.setScalar(base);
    root.add(built.group);
    root.visible = false;
    scene.add(root);
    const sphere = new THREE.Box3().setFromObject(built.group).getBoundingSphere(new THREE.Sphere());
    const rnd = (k) => {
      const x = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453;
      return x - Math.floor(x);
    };
    return {
      id,
      root,
      built,
      radius: sphere.radius,
      float: {
        fx: 0.19 + rnd(1) * 0.13,
        fy: 0.15 + rnd(2) * 0.14,
        fz: 0.12 + rnd(3) * 0.09,
        px: rnd(4) * 6.28,
        py: rnd(5) * 6.28,
        pz: rnd(6) * 6.28,
        amp: 0.09 + rnd(7) * 0.07,
        rot: 0.05 + rnd(8) * 0.05,
      },
      pos: new THREE.Vector3(),
      off: new THREE.Vector3(),
      offV: new THREE.Vector3(),
      tilt: new THREE.Vector2(),
      intro: reduced ? 1 : 0,
      visible: false,
    };
  });
  const byId = Object.fromEntries(tools.map((t) => [t.id, t]));
  const focus = Object.fromEntries(ids.map((id) => [id, 0]));

  // ——— Posproceso (solo escritorio) ———
  let usePost = !mobile && !reduced;
  let useDof = usePost;
  let dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.75 : 1.5);
  const minDpr = mobile ? 1.15 : 1;
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quadGeo = new THREE.PlaneGeometry(2, 2);
  const quad = new THREE.Mesh(quadGeo);
  quad.frustumCulled = false;
  const quadScene = new THREE.Scene();
  quadScene.add(quad);
  let rt = null;
  const bloomRT = [];
  const LEVELS = 4;
  let mats = null;

  const makeMat = (frag, uniforms, extra = {}) =>
    new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, ...extra });

  const setupPost = () => {
    rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4) });
    for (let i = 0; i < LEVELS; i++) bloomRT.push(new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }));
    mats = {
      bright: makeMat(BRIGHT, { tColor: { value: rt.texture }, texel: { value: new THREE.Vector2() }, threshold: { value: 1.25 } }, { blending: THREE.NoBlending }),
      down: makeMat(DOWN, { tSrc: { value: null }, texel: { value: new THREE.Vector2() } }, { blending: THREE.NoBlending }),
      up: makeMat(UP, { tSrc: { value: null }, texel: { value: new THREE.Vector2() } }, { blending: THREE.AdditiveBlending, transparent: true }),
      comp: makeMat(
        COMPOSITE,
        {
          tColor: { value: rt.texture },
          tDepth: { value: rt.depthTexture },
          tBloom: { value: bloomRT[0].texture },
          texel: { value: new THREE.Vector2() },
          near: { value: camera.near },
          far: { value: camera.far },
          focus: { value: CAM_Z },
          aperture: { value: 2.4 },
          maxBlur: { value: 9 },
          bloom: { value: 0.55 },
          useDof: { value: 1 },
        },
        { blending: THREE.NoBlending }
      ),
    };
    mats.comp.toneMapped = true;
  };
  if (usePost) setupPost();

  const view = { w: 1, h: 1, aspect: 1, gS: 1 };
  const resize = () => {
    // tamaño real del lienzo (100lvh en móvil: no cambia al mostrarse/ocultarse la barra del navegador)
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    view.w = w;
    view.h = h;
    view.aspect = w / h;
    view.gS = mobile ? clamp(0.7 + view.aspect * 0.55, 0.9, 1.1) : clamp(0.4 + view.aspect * 0.36, 0.78, 1.05);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = view.aspect;
    camera.updateProjectionMatrix();
    if (rt) {
      const W = Math.floor(w * dpr);
      const H = Math.floor(h * dpr);
      rt.setSize(W, H);
      for (let i = 0; i < LEVELS; i++) bloomRT[i].setSize(Math.max(1, W >> (i + 1)), Math.max(1, H >> (i + 1)));
      mats.comp.uniforms.texel.value.set(1 / W, 1 / H);
      mats.comp.uniforms.maxBlur.value = 8 * dpr * Math.min(1.2, w / 1440);
      mats.comp.uniforms.aperture.value = 2.3 * dpr * Math.min(1.2, w / 1440);
      mats.bright.uniforms.texel.value.set(1 / W, 1 / H);
    }
  };
  resize();

  // ——— Estado compartido con main.js ———
  let tracks = null;
  let layout = null;
  const params = {
    intro: reduced ? 'done' : 'pre', // pre → cut → emerge → done
    cutU: 0, // avance de las tijeras sobre la línea del corte
    cutLine: { x0: 0, y0: 0, x1: 1, y1: 1 }, // px de pantalla
    scissorsBack: 0, // tras el corte, las tijeras vuelven a su sitio
    frozen: reduced,
    glint: 0,
    bloomBase: 0.5,
  };
  const mouse = { x: -9999, y: -9999, active: false, gx: 0, gy: 0, gyro: false };

  const setLayout = (L) => {
    layout = L;
    tracks = buildTracks(L, ids);
  };

  const toWorld = (nx, ny, z, out) => {
    const hh = (CAM_Z - z) * TAN;
    return out.set(nx * hh * view.aspect, ny * hh, z);
  };
  const pxPerWorld = (z) => view.h / (2 * (CAM_Z - z) * TAN);
  const pxToN = (x, y) => ({ x: (x / view.w) * 2 - 1, y: 1 - (y / view.h) * 2 });

  // Pose de las tijeras sobre la línea del corte (u: 0 inicio → 1 final, puede pasar de 1)
  const cutPose = (u) => {
    const c = params.cutLine;
    const n = pxToN(c.x0 + (c.x1 - c.x0) * u, c.y0 + (c.y1 - c.y0) * u);
    // tijeras que "muerden" la tela: se abren y cierran mientras avanzan
    const open = 0.08 + 0.46 * Math.abs(Math.sin(u * Math.PI * 2.5));
    return { x: n.x, y: n.y, z: CUT_Z, rx: 0.05, ry: 0.32, rz: CUT_RZ, s: CUT_S, still: 1, open };
  };
  // Punto de la línea del corte más cercano a una posición (para que salgan "de la herida")
  const spawnOnCut = (pose) => {
    const c = params.cutLine;
    const px = ((pose.x + 1) / 2) * view.w;
    const py = ((1 - pose.y) / 2) * view.h;
    const dx = c.x1 - c.x0;
    const dy = c.y1 - c.y0;
    const t = clamp(((px - c.x0) * dx + (py - c.y0) * dy) / (dx * dx + dy * dy), 0.12, 0.88);
    const n = pxToN(c.x0 + dx * t, c.y0 + dy * t);
    return { ...pose, x: n.x, y: n.y, z: -2.6, s: pose.s * 0.18, rz: CUT_RZ + Math.PI / 2, ry: pose.ry + 1.4 };
  };

  const tmp = new THREE.Vector3();
  const target = new THREE.Vector3();
  const offT = new THREE.Vector3();
  let time = 0;
  let lastScroll = 0;

  let frames = 0;
  let accum = 0;
  let slow = 0;

  const tick = (dtRaw, scrollOverride) => {
    if (!tracks) return;
    const dt = Math.min(0.05, Math.max(0.001, dtRaw));
    time += params.frozen ? 0 : dt;
    const scroll = params.frozen ? 0 : scrollOverride ?? (window.scrollY || window.pageYOffset);
    const ctx = { t: time, scroll, view, L: layout, params, focus };

    // Destellos al hacer scroll: el estudio gira (los reflejos recorren el oro) y el bloom respira
    const vel = Math.abs(scroll - lastScroll) / dt;
    lastScroll = scroll;
    params.glint = damp(params.glint, Math.min(1, vel / 2400), vel / 2400 > params.glint ? 6 : 1.6, dt);
    scene.environmentRotation.y = 0.4 + scroll * 0.00042 + Math.sin(time * 0.05) * 0.05;
    scene.environmentRotation.x = Math.sin(scroll * 0.0003) * 0.12;
    if (mats) mats.comp.uniforms.bloom.value = params.bloomBase + params.glint * 0.55;
    M.hairUniforms.uTime.value = time;

    let anyVisible = false;
    for (const tool of tools) {
      let pose = evalTrack(tracks[tool.id], ctx);

      if (params.intro === 'pre') {
        tool.root.visible = false;
        tool.visible = false;
        continue;
      }
      if (params.intro === 'cut') {
        if (tool.id !== 'scissors') {
          tool.root.visible = false;
          tool.visible = false;
          continue;
        }
        pose = cutPose(params.cutU);
      } else if (params.intro === 'emerge') {
        if (tool.id === 'scissors') {
          const b = params.scissorsBack;
          if (b < 1) {
            // vuelven desde la esquina por donde salieron, girando hasta su pose
            const out = cutPose(1.2);
            pose = lerpPose({ ...out, still: 1 }, pose, ease.inOut(b));
          }
        } else if (tool.intro < 1) {
          const e = ease.out(clamp(tool.intro, 0, 1));
          pose = lerpPose(spawnOnCut(pose), pose, e);
          if (tool.intro < 0.01) pose.s = 0;
        }
      }

      const s = pose.s * view.gS;
      if (Math.abs(pose.y) > 2.0 || Math.abs(pose.x) > 2.2 || s < 0.01) {
        tool.root.visible = false;
        tool.visible = false;
        continue;
      }
      tool.visible = true;
      tool.root.visible = true;
      anyVisible = true;

      toWorld(pose.x, pose.y, pose.z, target);
      const f = tool.float;
      const still = clamp(+(pose.still || 0), 0, 1);
      const amp = params.frozen ? 0 : f.amp * (1 - still);
      target.x += Math.sin(time * f.fx + f.px) * amp;
      target.y += Math.sin(time * f.fy + f.py) * amp * 1.2;
      target.z += Math.sin(time * f.fz + f.pz) * amp * 0.8;

      // Cursor: se apartan con un muelle críticamente amortiguado y se inclinan hacia él
      offT.set(0, 0, 0);
      if (mouse.active && !mobile && still < 0.98) {
        tmp.copy(target).add(tool.off).project(camera);
        const sx = (tmp.x * 0.5 + 0.5) * view.w;
        const sy = (-tmp.y * 0.5 + 0.5) * view.h;
        const dx = sx - mouse.x;
        const dy = sy - mouse.y;
        const dist = Math.hypot(dx, dy);
        const R = 240 + tool.radius * TOOL_SIZE[tool.id] * s * pxPerWorld(pose.z) * 0.12;
        if (dist < R && dist > 0.001) {
          const k = (1 - dist / R) ** 2 * 1.0 * (1 + Math.max(0, pose.z) * 0.12);
          offT.set((dx / dist) * k, (-dy / dist) * k, k * 0.3).multiplyScalar(1 - still);
        }
        tool.tilt.x = damp(tool.tilt.x, clamp((mouse.x - sx) / view.w, -0.5, 0.5) * 0.85, 2.6, dt);
        tool.tilt.y = damp(tool.tilt.y, clamp((mouse.y - sy) / view.h, -0.5, 0.5) * 0.85, 2.6, dt);
      } else if (mouse.gyro && !params.frozen) {
        tool.tilt.x = damp(tool.tilt.x, mouse.gx * 0.45, 2.6, dt);
        tool.tilt.y = damp(tool.tilt.y, mouse.gy * 0.45, 2.6, dt);
        offT.set(mouse.gx * 0.12, -mouse.gy * 0.08, 0);
      } else {
        tool.tilt.x = damp(tool.tilt.x, 0, 1.8, dt);
        tool.tilt.y = damp(tool.tilt.y, 0, 1.8, dt);
      }
      const w = 4.6; // muelle crítico: x'' = w²(objetivo − x) − 2w·x'  → sin rebote
      tool.offV.x += (w * w * (offT.x - tool.off.x) - 2 * w * tool.offV.x) * dt;
      tool.offV.y += (w * w * (offT.y - tool.off.y) - 2 * w * tool.offV.y) * dt;
      tool.offV.z += (w * w * (offT.z - tool.off.z) - 2 * w * tool.offV.z) * dt;
      tool.off.addScaledVector(tool.offV, dt);

      tool.pos.copy(target).add(tool.off);
      tool.root.position.copy(tool.pos);
      const r = params.frozen ? 0 : f.rot * (1 - still);
      tool.root.rotation.set(
        pose.rx + Math.sin(time * f.fy * 0.8 + f.pz) * r + tool.tilt.y,
        pose.ry + Math.sin(time * f.fx * 0.7 + f.py) * r * 1.4 + tool.tilt.x,
        pose.rz + Math.sin(time * f.fz + f.px) * r * 0.5
      );
      tool.root.scale.setScalar(s);
      if (tool.built.setOpen) tool.built.setOpen(pose.open ?? 0.36);
    }

    render(anyVisible);

    // Si el equipo no llega (~48 fps), primero quitamos el desenfoque y después bajamos resolución
    if (!params.frozen && anyVisible) {
      frames++;
      accum += dtRaw;
      if (frames >= 90) {
        const avg = accum / frames;
        if (avg > 0.0215) {
          slow++;
          if (useDof && slow >= 2) {
            useDof = false;
            if (mats) mats.comp.uniforms.useDof.value = 0;
          } else if (slow >= 3 && dpr > minDpr) {
            dpr = Math.max(minDpr, dpr - 0.25);
            resize();
          } else if (slow >= 5 && usePost) {
            usePost = false;
          }
        } else slow = Math.max(0, slow - 1);
        frames = 0;
        accum = 0;
      }
    }
  };

  let wasVisible = true;
  const rects = [];
  const pass = (mat, target) => {
    quad.material = mat;
    renderer.setRenderTarget(target);
    renderer.render(quadScene, quadCam);
  };
  const render = (anyVisible) => {
    if (!anyVisible) {
      if (wasVisible) {
        renderer.setRenderTarget(null);
        renderer.clear();
      }
      wasVisible = false;
      return;
    }
    wasVisible = true;
    if (!usePost) {
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      return;
    }
    renderer.setRenderTarget(rt);
    renderer.clear();
    renderer.render(scene, camera);
    // bloom: brillo → bajar ×4 → subir sumando
    renderer.autoClear = false;
    pass(mats.bright, bloomRT[0]);
    for (let i = 1; i < LEVELS; i++) {
      mats.down.uniforms.tSrc.value = bloomRT[i - 1].texture;
      mats.down.uniforms.texel.value.set(1 / bloomRT[i - 1].width, 1 / bloomRT[i - 1].height);
      pass(mats.down, bloomRT[i]);
    }
    for (let i = LEVELS - 2; i >= 0; i--) {
      mats.up.uniforms.tSrc.value = bloomRT[i + 1].texture;
      mats.up.uniforms.texel.value.set(1 / bloomRT[i + 1].width, 1 / bloomRT[i + 1].height);
      pass(mats.up, bloomRT[i]);
    }
    renderer.autoClear = true;
    // composición solo en los rectángulos de pantalla donde hay herramientas (+ halo)
    renderer.setRenderTarget(null);
    renderer.setScissorTest(false);
    renderer.clear();
    rects.length = 0;
    const margin = mats.comp.uniforms.maxBlur.value / dpr + 70;
    for (const tool of tools) {
      if (!tool.visible) continue;
      tmp.copy(tool.pos).project(camera);
      const cx = (tmp.x * 0.5 + 0.5) * view.w;
      const cy = (tmp.y * 0.5 + 0.5) * view.h;
      const rp = tool.radius * tool.root.scale.x * pxPerWorld(tool.pos.z) * 1.05 + margin;
      const x0 = Math.max(0, Math.floor(cx - rp));
      const y0 = Math.max(0, Math.floor(cy - rp));
      const x1 = Math.min(view.w, Math.ceil(cx + rp));
      const y1 = Math.min(view.h, Math.ceil(cy + rp));
      if (x1 > x0 && y1 > y0) rects.push([x0, y0, x1 - x0, y1 - y0]);
    }
    quad.material = mats.comp;
    renderer.setScissorTest(true);
    for (const [x, y, w, h] of rects) {
      renderer.setScissor(x, y, w, h);
      renderer.render(quadScene, quadCam);
    }
    renderer.setScissorTest(false);
  };

  // Precompila sombreadores (evita tirones en la intro)
  for (const t of tools) t.root.visible = true;
  await renderer.compileAsync(scene, camera).catch(() => renderer.compile(scene, camera));
  for (const t of tools) t.root.visible = false;
  if (usePost) {
    quad.material = mats.comp;
    renderer.compile(quadScene, quadCam);
  }

  return {
    tools,
    byId,
    focus,
    params,
    mouse,
    setLayout,
    resize,
    tick,
    renderOnce: () => tick(1 / 60, 0),
    has: (id) => !!byId[id],
  };
};
