// Le nuvole vere viste dallo spazio: una mappa delle nuvole di tutta la Terra (Solar System Scope, CC BY 4.0)
// su un guscio a 7 km di quota, con i bordi rotti da un rumore fine, illuminate dal sole attraverso l'atmosfera.
// Sopra le tappe (Italia e Yucatán) il cielo è sereno; da vicino al suolo le nuvole si dissolvono.
// Le stesse nuvole fanno ombra sulla superficie (GLSL_NUVOLE, usato da superficie.js).
import * as THREE from 'three';
import { GLSL_ATMO } from './atmosfera.js';
import { R, versore } from './geo3d.js';

export const QUOTA_NUVOLE = 70;   // unità (7 km)

export const GLSL_NUVOLE = /* glsl */ `
uniform sampler2D uNuvole;
uniform float uNuvoleAlfa;
uniform vec4 uMascA[2];
uniform vec2 uMascB[2];
float copertura(vec2 g) { return texture2D(uNuvole, vec2(fract(g.x / 360.0 + 0.5), clamp(g.y / 180.0 + 0.5, 0.0, 1.0))).r; }
float mascheraNuvole(vec3 U) {
  float m = 1.0;
  for (int i = 0; i < 2; i++) {
    float a = acos(clamp(dot(U, uMascA[i].xyz), -1.0, 1.0));
    m *= smoothstep(uMascB[i].x, uMascB[i].x + uMascB[i].y, a);
  }
  return m;
}
float ombraNuvole(vec2 g, vec3 U, vec3 L, vec3 E, vec3 Nn) {
  if (uNuvoleAlfa < 0.001) return 1.0;
  float mu = max(dot(U, L), 0.1);
  float k = 7.0 / mu / 111.195;
  vec2 o = vec2(dot(L, E) * k / max(cos(radians(g.y)), 0.05), dot(L, Nn) * k);
  float c = copertura(g + o);
  return 1.0 - 0.7 * uNuvoleAlfa * smoothstep(0.3, 0.85, c) * mascheraNuvole(U);
}
`;

/** Le uniformi delle nuvole (condivise con la superficie). */
export function uniformiNuvole(tex) {
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return {
    uNuvole: { value: tex }, uNuvoleAlfa: { value: 1 },
    uMascA: { value: [new THREE.Vector4(0, 1, 0, 0), new THREE.Vector4(0, 1, 0, 0)] },
    uMascB: { value: [new THREE.Vector2(0, 0.01), new THREE.Vector2(0, 0.01)] },
  };
}

/** Cielo sereno sopra un luogo: raggio e sfumatura in km. */
export function impostaMaschera(U, i, lon, lat, raggio, sfuma) {
  const v = versore(lon, lat);
  U.uMascA.value[i].set(v.x, v.y, v.z, 0);
  U.uMascB.value[i].set(raggio / 6371, sfuma / 6371);
}

export function creaNuvole(geometria, luce, nuvole, rumore) {
  const m = new THREE.ShaderMaterial({
    uniforms: { ...luce, ...nuvole, uRumore: { value: rumore } },
    transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      attribute vec2 geo; attribute vec3 su;
      varying vec2 vGeo; varying vec3 vSu;
      void main() { vGeo = geo; vSu = su; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      precision highp sampler3D;
      ${GLSL_ATMO}
      ${GLSL_NUVOLE}
      uniform sampler3D uRumore;
      uniform vec3 uSole, uColSole, uAmbiente;
      uniform float uIntSole;
      varying vec2 vGeo; varying vec3 vSu;
      void main() {
        vec3 U = normalize(vSu);
        float c = copertura(vGeo);
        vec3 q = U * 37.0;
        float n = texture(uRumore, q).r * 0.55 + texture(uRumore, q * 4.1).g * 0.3 + texture(uRumore, q * 13.0).g * 0.15;
        float d = c - (1.0 - n) * 0.42 * (1.0 - c * 0.6);
        float a = smoothstep(0.12, 0.62, d) * mascheraNuvole(U) * uNuvoleAlfa;
        if (a < 0.004) discard;
        float mu = dot(U, uSole);
        vec3 sole = uColSole * uIntSole * luceSole(7.0, mu);
        vec3 col = vec3(0.92) * (sole * (0.45 + 0.55 * max(mu, 0.0)) + uAmbiente * 0.5 * smoothstep(-0.2, 0.3, mu)) / 3.14159265;
        gl_FragColor = vec4(col, a * 0.96);
      }`,
  });
  const mesh = new THREE.Mesh(geometria, m);
  mesh.renderOrder = 5;
  mesh.frustumCulled = false;
  return mesh;
}

export { R };
