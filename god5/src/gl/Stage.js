import * as THREE from 'three';
import { Hands } from './hands/Hands.js';
import { Stars } from './Stars.js';
import { Dream } from './Dream.js';

// Scena WebGL di sfondo: mani di particelle, cielo, costellazione del sogno.
export class Stage {
  constructor(canvas, quality) {
    this.quality = quality;
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    this.renderer.setClearColor(0x050505, 1);
    // un errore di compilazione non deve lasciare lo schermo vuoto: lo segnaliamo e si passa al piano B
    this.shaderError = false;
    this.renderer.debug.onShaderError = (gl, program, vs, fs) => {
      this.shaderError = true;
      console.warn('[GOD5] shader non compilato:', gl.getProgramInfoLog(program), gl.getShaderInfoLog(fs), gl.getShaderInfoLog(vs));
    };
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
    this.camera.position.set(0, 0, 6);
    this.lookAt = new THREE.Vector3();
    this.clearColor = new THREE.Color();
    this.dark = new THREE.Color(0x050505);
    this.light = new THREE.Color(0xf2f2f2);

    this.shared = {
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
      uViewport: { value: new THREE.Vector2(1, 1) },
      uTorch: { value: new THREE.Vector3(0, 0, 300) },
      uTorchMix: { value: 0 },
      uLightDir: { value: new THREE.Vector3(-0.45, 0.6, 0.75).normalize() },
      uInvert: { value: 0 },
      uGain: { value: 1.6 },
      // luci della scultura
      uKeyDir: { value: new THREE.Vector3(-0.5, 0.62, 0.78).normalize() },
      uKeyAmt: { value: 1 },
      uTorchPos: { value: new THREE.Vector3(0, 0, 1.4) },
      uTorchAmt: { value: 0 },
      uBg: { value: new THREE.Color(0x050505) },
    };
    this.ray = new THREE.Vector3();
    this.torchOffset = new THREE.Vector3(-0.32, 0.38, 0.25);
    this.stars = new Stars(quality.stars, this.shared);
    this.scene.add(this.stars.points);
    this.dream = new Dream(quality.dream, this.shared);
    this.scene.add(this.dream.group);
    this.hands = null;
    this.resize();
  }

  setHands(data, real = null) {
    this.hands = new Hands(data, this.shared, real);
    this.scene.add(this.hands.group, this.hands.mist.group);
  }

  /** Compila le sculture e verifica che il browser le sappia disegnare. */
  checkHands() {
    const r = this.renderer;
    r.compile(this.scene, this.camera);
    const gl = r.getContext();
    for (const m of [this.hands.big.material, this.hands.small.material]) {
      const prog = r.properties.get(m).currentProgram;
      if (prog && prog.program && !gl.getProgramParameter(prog.program, gl.LINK_STATUS)) return false;
    }
    return !this.shaderError;
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, this.quality.dpr);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.shared.uViewport.value.set(w, h);
    this.shared.uPixelRatio.value = dpr;
    this.width = w;
    this.height = h;
    this.aspect = w / h;
  }

  /** Distanza della camera: su schermi stretti si allontana perché le mani restino intere. */
  fitDistance(base) {
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const needed = 1.05 / (tanHalf * this.aspect);
    return Math.max(base, needed);
  }

  render(state, time) {
    const s = this.shared;
    s.uTime.value = time;
    s.uInvert.value = state.invert;
    s.uTorch.value.set(state.torchX, this.height - state.torchY, state.torchR);
    s.uTorchMix.value = state.torchMix;

    this.clearColor.copy(this.dark).lerp(this.light, state.invert);
    this.renderer.setClearColor(this.clearColor, 1);
    // gli shader scrivono valori già "da schermo": il fondo va passato in sRGB, come lo vede l'occhio
    s.uBg.value.copy(this.clearColor).convertLinearToSRGB();

    const cam = this.camera;
    const dist = this.fitDistance(state.camDist);
    cam.position.set(state.camX, state.camY, dist);
    this.lookAt.set(state.camX * 0.6, state.camY * 0.6 + state.lookY, 0);
    cam.lookAt(this.lookAt);
    cam.updateMatrixWorld();

    // la torcia: il punto sotto il cursore, su un piano davanti alla scultura
    this.ray.set((state.torchX / this.width) * 2 - 1, 1 - (state.torchY / this.height) * 2, 0.5).unproject(cam).sub(cam.position).normalize();
    const k = (0.75 - cam.position.z) / this.ray.z;
    s.uTorchPos.value.copy(cam.position).addScaledVector(this.ray, k).add(this.torchOffset);
    s.uTorchAmt.value = state.torchMix * (state.torchOn ?? 1);
    s.uKeyAmt.value = 1 - state.torchMix * 0.74;

    if (this.hands) {
      if (this.shaderError && !this.hands.dustOnly) this.hands.setDustOnly(true);
      this.hands.update(state.hands, time);
    }
    this.stars.update(state.starsAlpha, state.skyShift, state.invert);
    this.dream.update({
      time,
      alpha: state.dreamAlpha,
      recompose: state.recompose,
      textX: state.textX,
      textY: state.textY,
      skyShift: state.skyShift * this.height * -0.15,
      invert: state.invert,
    });
    this.renderer.render(this.scene, cam);
  }

  dispose() {
    this.renderer.dispose();
  }
}
