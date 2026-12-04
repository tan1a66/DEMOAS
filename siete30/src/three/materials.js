import * as THREE from 'three';

// Materiales de las herramientas: oro pulido, cromo negro, laca negra, cristal, esmalte,
// cerdas y cabello con degradado balayage. El brillo del oro sale de un estudio fotográfico
// procedural (softboxes cálidos sobre negro) que se pre-filtra con PMREM: sin HDR que descargar.

const hdr = (hex, k) => new THREE.Color(hex).multiplyScalar(k);

export const createStudioEnv = (renderer) => {
  const scene = new THREE.Scene();
  const room = new THREE.Mesh(
    new THREE.SphereGeometry(20, 32, 16),
    new THREE.MeshBasicMaterial({ color: hdr('#0c0a08', 1), side: THREE.BackSide })
  );
  scene.add(room);

  const panel = (w, h, color, k, pos, look = [0, 0, 0]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: hdr(color, k), side: THREE.DoubleSide }));
    m.position.set(...pos);
    m.lookAt(...look);
    scene.add(m);
    return m;
  };
  // luz principal cálida (arriba a la izquierda, delante)
  panel(9, 6, '#fff1dc', 5.2, [-7, 7, 9]);
  // tiras verticales doradas a los lados: dibujan las aristas brillantes del oro
  panel(1.1, 16, '#ffd59a', 6.5, [11, 0, 3]);
  panel(0.8, 16, '#f6c983', 4.2, [-11, -1, -2]);
  // corona de luz cenital
  panel(14, 1.2, '#fff5e6', 4.4, [0, 12, 0]);
  // rebote del suelo muy tenue
  panel(30, 30, '#3a2a18', 0.9, [0, -12, 0]);
  // ecos de los sillones de terciopelo (teal y blush), sutiles
  panel(6, 7, '#2e8c8c', 1.1, [8, 2, -12]);
  panel(6, 7, '#c98a8e', 0.9, [-9, -3, -11]);
  // pequeño destello frontal que da vida a las caras planas
  panel(3, 3, '#fff8ee', 3.0, [3, -2, 14]);
  // gran difusor frontal muy tenue: las caras planas del oro (hojas, pinza) no se apagan
  panel(18, 10, '#f3d7a4', 0.75, [0, 1, 15]);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(scene, 0.035).texture;
  pmrem.dispose();
  scene.traverse((o) => {
    o.geometry?.dispose();
    o.material?.dispose();
  });
  return tex;
};

// Textura de rugosidad con vetas finas (para el oro cepillado de algunas piezas)
const brushedTex = () => {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#8a8a8a';
  x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 700; i++) {
    const y = Math.random() * 256;
    const g = 110 + Math.random() * 60;
    x.strokeStyle = `rgba(${g},${g},${g},${0.2 + Math.random() * 0.3})`;
    x.lineWidth = Math.random() * 1.2;
    x.beginPath();
    x.moveTo(0, y);
    x.lineTo(256, y + (Math.random() - 0.5) * 2);
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 4);
  return t;
};

export const createMaterials = ({ mobile }) => {
  const brushed = brushedTex();
  const glassReal = !mobile;

  const M = {
    gold: new THREE.MeshPhysicalMaterial({
      color: '#e9c27c',
      metalness: 1,
      roughness: 0.17,
      clearcoat: 0.35,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.25,
    }),
    goldSatin: new THREE.MeshPhysicalMaterial({
      color: '#dcb46e',
      metalness: 1,
      roughness: 0.34,
      roughnessMap: brushed,
      envMapIntensity: 1.15,
    }),
    // hojas de las tijeras: oro con un pulido espejo apenas satinado
    blade: new THREE.MeshPhysicalMaterial({
      color: '#ecc985',
      metalness: 1,
      roughness: 0.24,
      roughnessMap: brushed,
      clearcoat: 0.6,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.5,
    }),
    goldPale: new THREE.MeshPhysicalMaterial({
      color: '#f1d6a0',
      metalness: 1,
      roughness: 0.12,
      envMapIntensity: 1.3,
    }),
    chrome: new THREE.MeshPhysicalMaterial({
      color: '#2b2a2c',
      metalness: 1,
      roughness: 0.1,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.35,
    }),
    lacquer: new THREE.MeshPhysicalMaterial({
      color: '#0c0c0d',
      metalness: 0.0,
      roughness: 0.28,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.1,
    }),
    bristle: new THREE.MeshStandardMaterial({ color: '#1a1714', roughness: 0.5, metalness: 0.2 }),
    bristleTip: new THREE.MeshStandardMaterial({ color: '#e2c286', roughness: 0.25, metalness: 0.9 }),
    dyeBristle: new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.42,
      metalness: 0.15,
      sheen: 0.8,
      sheenColor: new THREE.Color('#e8cb8e'),
      sheenRoughness: 0.5,
    }),
    glass: glassReal
      ? new THREE.MeshPhysicalMaterial({
          color: '#ffffff',
          metalness: 0,
          roughness: 0.04,
          transmission: 1,
          thickness: 0.35,
          ior: 1.5,
          envMapIntensity: 1.4,
          clearcoat: 1,
          clearcoatRoughness: 0.02,
          specularIntensity: 1,
        })
      : new THREE.MeshPhysicalMaterial({
          color: '#f4efe8',
          metalness: 0,
          roughness: 0.04,
          transparent: true,
          opacity: 0.22,
          envMapIntensity: 2.2,
          clearcoat: 1,
          depthWrite: false,
        }),
    // esmalte: granate profundo con un toque blush
    polish: new THREE.MeshPhysicalMaterial({
      color: '#5a0f1f',
      metalness: 0.0,
      roughness: 0.12,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      sheen: 0.6,
      sheenColor: new THREE.Color('#c98a8e'),
      envMapIntensity: 1.2,
    }),
    // agua del head spa: un susurro del teal de los sillones
    water: new THREE.MeshPhysicalMaterial({
      color: '#2e8c8c',
      emissive: '#062c2b',
      metalness: 0,
      roughness: 0.06,
      transparent: true,
      opacity: 0.82,
      clearcoat: 1,
      envMapIntensity: 1.6,
    }),
    // cristal del atomizador: esmerilado suave para que se lea sobre el negro
    frost: new THREE.MeshPhysicalMaterial({
      color: '#4a433b',
      metalness: 0,
      roughness: 0.1,
      transparent: true,
      opacity: 0.34,
      envMapIntensity: 3.4,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    // cristal tallado: sobre negro la transmisión se vería negra, así que vive de sus reflejos
    crystal: new THREE.MeshPhysicalMaterial({
      color: '#fff6e6',
      metalness: 0.2,
      roughness: 0.0,
      ior: 2.4,
      specularIntensity: 1,
      envMapIntensity: 3.2,
      iridescence: 0.6,
      iridescenceIOR: 1.6,
      clearcoat: 1,
    }),
    hair: new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      metalness: 0.25,
      roughness: 0.36,
      sheen: 0.3,
      sheenColor: new THREE.Color('#9c7a4a'),
      sheenRoughness: 0.45,
      envMapIntensity: 0.85,
    }),
  };

  // Vaivén lento del mechón: el desplazamiento crece hacia las puntas (atributo aT: 0 raíz → 1 punta)
  const hairUniforms = { uTime: { value: 0 }, uSway: { value: 1 } };
  M.hair.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = hairUniforms.uTime;
    shader.uniforms.uSway = hairUniforms.uSway;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float aT;
attribute float aSeed;
uniform float uTime;
uniform float uSway;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
float k = pow(aT, 1.6) * uSway;
transformed.x += sin(uTime * 0.9 + aT * 4.2 + aSeed * 0.6) * 0.045 * k;
transformed.z += cos(uTime * 0.7 + aT * 3.1 + aSeed) * 0.035 * k;
transformed.y += sin(uTime * 0.5 + aT * 2.0) * 0.008 * k;`
      );
  };
  M.hair.customProgramCacheKey = () => 'siete30-hair';
  M.hairUniforms = hairUniforms;

  return M;
};
