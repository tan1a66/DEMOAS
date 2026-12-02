import * as THREE from 'three';

// Cielo: polvere di stelle in spazio schermo, appena percettibile, che respira.
const vertexShader = /* glsl */ `
  attribute vec4 aRand;
  uniform vec2 uViewport;
  uniform float uTime;
  uniform float uShift;
  uniform float uPixelRatio;
  varying float vAlpha;
  void main() {
    vec2 p = position.xy;
    p.y = fract(p.y + uShift * (0.2 + aRand.z * 0.6));
    p.x += sin(uTime * 0.05 + aRand.x * 6.28) * 0.004;
    gl_Position = vec4(p * 2.0 - 1.0, 0.9995, 1.0);
    float tw = 0.55 + 0.45 * sin(uTime * (0.6 + aRand.y * 1.8) + aRand.w * 6.28);
    vAlpha = tw * (0.25 + aRand.x * 0.75);
    gl_PointSize = (0.8 + pow(aRand.y, 6.0) * 3.2) * uPixelRatio;
  }
`;
const fragmentShader = /* glsl */ `
  uniform float uAlpha;
  uniform float uInvert;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float a = (1.0 - smoothstep(0.0, 0.5, d)) * vAlpha * uAlpha;
    gl_FragColor = vec4(vec3(mix(1.0, 0.1, uInvert)), a);
  }
`;

export class Stars {
  constructor(count, shared) {
    const pos = new Float32Array(count * 3);
    const rand = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = Math.random();
      // più fitte in alto: è il cielo
      pos[i * 3 + 1] = 1 - Math.pow(Math.random(), 1.6) * 0.95;
      for (let k = 0; k < 4; k++) rand[i * 4 + k] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aRand', new THREE.BufferAttribute(rand, 4));
    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: { ...shared, uAlpha: { value: 0 }, uShift: { value: 0 } },
      transparent: true,
      depthTest: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 1;
  }

  update(alpha, shift, invert) {
    this.material.uniforms.uAlpha.value = alpha;
    this.material.uniforms.uShift.value = shift;
    this.points.visible = alpha > 0.002;
    this.material.blending = invert > 0.5 ? THREE.NormalBlending : THREE.AdditiveBlending;
  }
}
