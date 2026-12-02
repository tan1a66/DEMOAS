import * as THREE from 'three';

// Nebbia ai polsi: piccoli veli di fumo (come nelle transizioni) che nascondono dove la mano finisce.
const vertexShader = /* glsl */ `
  uniform vec3 uCenter;
  uniform float uSize;
  varying vec2 vUv;
  void main() {
    vUv = position.xy + 0.5;
    vec4 mv = viewMatrix * vec4(uCenter, 1.0);
    mv.xy += position.xy * uSize;
    gl_Position = projectionMatrix * mv;
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uAlpha;
  uniform float uSeed;
  uniform float uInvert;
  uniform vec3 uBg;
  varying vec2 vUv;
  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.03 + 7.1;
      a *= 0.5;
    }
    return v;
  }
  void main() {
    vec2 p = vUv * 2.2 + uSeed;
    float t = uTime * 0.06;
    vec2 q = vec2(fbm(p + vec2(0.0, t)), fbm(p + vec2(4.2, -t)));
    float n = fbm(p + q * 1.8 + vec2(t * 0.7, -t * 0.4));
    float r = length(vUv - 0.5) * 2.0;
    // corpo del velo del colore del fondo (nasconde), filamenti appena più chiari/scuri (fumo)
    float body = (1.0 - smoothstep(0.1, 1.0, r)) * smoothstep(0.25, 0.7, n);
    float wisp = smoothstep(0.55, 0.75, n) * (1.0 - smoothstep(0.4, 1.0, r));
    vec3 col = mix(uBg, mix(vec3(0.34), vec3(0.62), uInvert), wisp * 0.55);
    gl_FragColor = vec4(col, body * uAlpha * 0.85);
  }
`;

const ANCHORS = [
  // [mano, x nello spazio della mano, dimensione, seme]
  ['big', -0.68, 0.95, 1.3],
  ['big', -0.95, 1.25, 4.7],
  ['small', -1.15, 0.6, 2.6],
];

export class Mist {
  constructor(shared) {
    const geo = new THREE.PlaneGeometry(1, 1);
    this.group = new THREE.Group();
    this.items = ANCHORS.map(([hand, x, size, seed]) => {
      const uniforms = {
        uTime: shared.uTime,
        uInvert: shared.uInvert,
        uBg: shared.uBg,
        uCenter: { value: new THREE.Vector3() },
        uSize: { value: size },
        uAlpha: { value: 1 },
        uSeed: { value: seed },
      };
      const material = new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, material);
      mesh.frustumCulled = false;
      mesh.renderOrder = 5;
      this.group.add(mesh);
      return { hand, local: new THREE.Vector3(x, 0, 0), uniforms, material, mesh };
    });
  }

  /** rigs: { big, small } ; alpha: { big, small } */
  update(rigs, matrixWorld, alpha, invert) {
    for (const it of this.items) {
      const rig = rigs[it.hand];
      it.uniforms.uCenter.value.copy(it.local).applyMatrix4(rig.world[0]).applyMatrix4(matrixWorld);
      it.uniforms.uAlpha.value = alpha[it.hand];
      it.mesh.visible = alpha[it.hand] > 0.01;
    }
  }
}
