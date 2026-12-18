// Il cielo del viaggio: una cupola al tramonto (chiara all'orizzonte, il sole basso) e le nuvole di cotone,
// sfere opache raggruppate come nei plastici. Un mare di nuvole sotto i diorami e nuvole sparse alla loro quota:
// quando la camera vola, le nuvole vicine scorrono più veloci di quelle lontane (la profondità del viaggio).
import * as THREE from 'three';

export const COLORI_CIELO = {
  zenit: '#86B0B4',
  alto: '#C3D7D2',
  orizzonte: '#F6DFC0',
  sole: '#FBCB8E',
  sotto: '#EFD8BA',
};

/** Nuvole a due toni: calde dal lato del sole, fredde in ombra (la profondità viene dal contrasto caldo/freddo). */
export const SOLE_NUVOLE = { value: new THREE.Vector3(-0.72, 0.36, -0.34).normalize() };
function materialeNuvole() {
  return new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uLuce: { value: new THREE.Color('#FFF4E4') }, uOmbra: { value: new THREE.Color('#C7D2D4') }, uBase: { value: new THREE.Color('#AEBDC2') },
    }]),
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        mat4 m = modelMatrix * instanceMatrix;
        vec4 w = m * vec4(position, 1.0);
        vN = normalize(mat3(m) * normal);
        vV = cameraPosition - w.xyz;
        vec4 mvPosition = viewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <fog_pars_fragment>
      uniform vec3 uLuce, uOmbra, uBase, uSole;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vec3 n = normalize(vN);
        float l = dot(n, normalize(uSole));
        vec3 c = mix(uOmbra, uLuce, smoothstep(-0.25, 0.65, l));
        c = mix(c, uBase, smoothstep(-0.2, -0.85, n.y) * 0.6);                 // pancia più scura
        float bordo = pow(1.0 - max(dot(n, normalize(vV)), 0.0), 3.0);
        c = mix(c, uLuce, bordo * 0.35);                                        // bordo luminoso
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}

export function creaCielo(raggio = 6000) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uZenit: { value: new THREE.Color(COLORI_CIELO.zenit) }, uAlto: { value: new THREE.Color(COLORI_CIELO.alto) },
      uOrizzonte: { value: new THREE.Color(COLORI_CIELO.orizzonte) }, uSoleC: { value: new THREE.Color(COLORI_CIELO.sole) },
      uSotto: { value: new THREE.Color(COLORI_CIELO.sotto) }, uSole: { value: new THREE.Vector3(0, 0.2, -1).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() { vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenit, uAlto, uOrizzonte, uSoleC, uSotto, uSole;
      varying vec3 vDir;
      void main() {
        float y = vDir.y;
        vec3 c = mix(uOrizzonte, uAlto, smoothstep(0.0, 0.22, y));
        c = mix(c, uZenit, smoothstep(0.2, 0.75, y));
        c = mix(c, uSotto, smoothstep(0.0, -0.12, y));
        float s = max(dot(vDir, normalize(uSole)), 0.0);
        c = mix(c, uSoleC, pow(s, 6.0) * 0.55 + pow(s, 60.0) * 0.35);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(raggio, 48, 24), mat);
  m.frustumCulled = false;
  m.renderOrder = -10;
  return m;
}

function mulberry(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Nuvole di cotone. gruppi: [{ centro: [x, y, z], raggio, quante, scala: [min, max], schiacciata }]
 * Ogni nuvola è un grappolo di 5–9 sfere con la base piatta.
 */
export function creaNuvole(gruppi, seme = 3, escludi = null) {
  const rnd = mulberry(seme);
  const sfere = [];
  for (const g of gruppi) {
    for (let n = 0; n < g.quante; n++) {
      const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * g.raggio;
      const cx = g.centro[0] + Math.cos(a) * d, cz = g.centro[2] + Math.sin(a) * d;
      const cy = g.centro[1] + (rnd() - 0.5) * (g.spessore ?? 0);
      const s = g.scala[0] + rnd() * (g.scala[1] - g.scala[0]);
      const k = 5 + Math.floor(rnd() * 5);
      for (let q = 0; q < k; q++) {
        const r = s * (0.45 + rnd() * 0.55) * (q === 0 ? 1.25 : 1);
        const ox = (rnd() - 0.5) * s * 2.6, oz = (rnd() - 0.5) * s * 1.4;
        const oy = r * 0.35 * rnd();
        if (escludi && escludi(cx + ox, cy + oy, cz + oz, r * 1.3)) continue;   // niente sfere sulla rotta della camera
        sfere.push([cx + ox, cy + oy, cz + oz, r, g.schiacciata ?? 0.62]);
      }
    }
  }
  const geo = new THREE.IcosahedronGeometry(1, 2);
  const mat = materialeNuvole();
  mat.uniforms.uSole = SOLE_NUVOLE;
  const inst = new THREE.InstancedMesh(geo, mat, sfere.length);
  const m4 = new THREE.Matrix4();
  sfere.forEach(([x, y, z, r, sc], i) => {
    m4.makeScale(r, r * sc, r).setPosition(x, y, z);
    inst.setMatrixAt(i, m4);
  });
  inst.frustumCulled = false;
  return inst;
}
