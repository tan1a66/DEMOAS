// Shaders de la pared y la pintura. Se escriben en GLSL ES 1.00 y, si hay WebGL 2, se compilan
// como 3.00 con unas macros (así funcionan igual en Safari viejo y en el navegador de Instagram).

export const header = (gl2, stage) =>
  gl2
    ? `#version 300 es
precision highp float;
${stage === 'v' ? '#define attribute in\n#define varying out' : '#define varying in\nout vec4 fragColor_;\n#define gl_FragColor fragColor_\n#define texture2D texture'}
`
    : `${stage === 'f' ? '#extension GL_OES_standard_derivatives : enable\n' : ''}precision highp float;
`;

export const VERT = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

export const FRAG = `
uniform vec2 uRes;          // lienzo en píxeles del dispositivo
uniform float uDpr;
uniform vec2 uCenter;       // punto de la pantalla (px css) donde cae uFocus
uniform vec2 uFocus;        // unidades de logo
uniform float uScale;       // px css por unidad de logo
uniform float uBrush;       // frente del pincel (0..1)
uniform float uAA;
uniform float uTime;
uniform vec3 uLight;        // luz rasante
uniform float uEnv;         // posición de la ventana que se refleja en la pintura fresca
uniform float uFade;        // 0 = color plano del CSS (relevo sin salto), 1 = pared iluminada
uniform float uPool;        // intensidad de la mancha de luz cálida
uniform vec2 uPoolPos;      // centro de la luz (0..1 de pantalla)
uniform vec3 uWine;

uniform sampler2D uFieldA;
uniform sampler2D uShapeA;
uniform vec4 uRectA;
uniform vec2 uUvA;
uniform sampler2D uFieldT;
uniform sampler2D uShapeT;
uniform vec4 uRectT;
uniform vec2 uUvT;
uniform sampler2D uPlaster;
uniform sampler2D uBristle;
uniform sampler2D uAge;

float decodeT(vec4 f) { return (f.r * 65280.0 + f.g * 255.0) / 65535.0; }

// Muestra una capa: cobertura revelada, cuerpo, momento, cerdas y posición en el trazo
void layer(sampler2D fieldTex, sampler2D shapeTex, vec4 rect, vec2 uvs, vec2 p,
           inout float cov, inout float body, inout float t, inout float v, inout float s) {
  vec2 uv = (p - rect.xy) / rect.zw;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return;
  uv *= uvs;
  vec4 f = texture2D(fieldTex, uv);
  vec4 sh = texture2D(shapeTex, uv);
  float tt = decodeT(f);
  float rev = clamp((uBrush - tt) / uAA, 0.0, 1.0);
  float c = sh.r * rev;
  if (c > cov) { cov = c; body = sh.g; t = tt; v = f.b; s = f.a; }
}

float coverageAt(vec2 p) {
  float c = 0.0, b = 0.0, t = 0.0, v = 0.0, s = 0.0;
  layer(uFieldA, uShapeA, uRectA, uUvA, p, c, b, t, v, s);
  layer(uFieldT, uShapeT, uRectT, uUvT, p, c, b, t, v, s);
  return c;
}

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

void main() {
  vec2 frag = gl_FragCoord.xy;
  vec2 css = vec2(frag.x, uRes.y - frag.y) / uDpr;           // px css, y hacia abajo
  vec2 p = uFocus + (css - uCenter) / uScale;                   // unidades de logo
  float pxPerUnit = uScale * uDpr;

  // ——— Pared de yeso color vino ———
  float ph = texture2D(uPlaster, p / 150.0).r * 0.7 + texture2D(uPlaster, p / 41.0 + 0.37).r * 0.3;
  float Hw = ph * 1.6 * pxPerUnit;
  vec3 Nw = normalize(vec3(-dFdx(Hw), -dFdy(Hw), 1.0));
  vec3 L = normalize(uLight);
  float dw = dot(Nw, L) / L.z;                                   // 1 en lo plano
  vec2 sp = frag / uRes;
  float pool = exp(-pow(distance(sp * vec2(uRes.x / uRes.y, 1.0), uPoolPos * vec2(uRes.x / uRes.y, 1.0)) / 0.75, 2.0));
  float vig = smoothstep(1.25, 0.35, length((sp - 0.5) * vec2(1.0, 1.1)));
  vec3 wall = uWine * (1.0 + 0.16 * (dw - 1.0));
  wall *= mix(0.9, 1.0, vig) * (1.0 + uPool * (pool - 0.35));

  // ——— Pintura ———
  float cov = 0.0, body = 0.0, t = 0.0, v = 0.5, s = 0.0;
  layer(uFieldA, uShapeA, uRectA, uUvA, p, cov, body, t, v, s);
  layer(uFieldT, uShapeT, uRectT, uUvT, p, cov, body, t, v, s);

  float age = texture2D(uAge, vec2(t, 0.5)).r * 8.0;
  float wet = 1.0 - smoothstep(0.15, 3.6, age);
  wet *= step(0.001, cov);
  // ~5 surcos de cerdas a lo ancho del trazo, continuos a lo largo
  float bristle = texture2D(uBristle, vec2(v * 0.38, s * 0.55)).r;
  float load = mix(1.12, 0.9, smoothstep(0.0, 0.9, s));         // pincel cargado al apoyar
  float lift = smoothstep(0.94, 1.0, s);                          // el pincel se levanta
  float paintCov = cov * mix(1.0, smoothstep(0.3, 0.7, bristle + 0.35 - lift * 0.55), lift);
  // relieve: cordón redondeado + surcos de las cerdas (que se suavizan un poco al estar fresca)
  float relief = body * load + (bristle - 0.5) * body * mix(0.26, 0.18, wet);
  float Hp = paintCov * relief * 1.15 * pxPerUnit;
  vec3 Np = normalize(vec3(-dFdx(Hp), -dFdy(Hp), 1.0));

  vec3 gold = vec3(0.910, 0.804, 0.690);                          // #E8CDB0
  vec3 dryC = gold * vec3(0.9, 0.875, 0.845);                     // satinado: un poco más oscuro
  vec3 wetC = gold * vec3(1.035, 1.03, 1.02);
  vec3 alb = mix(dryC, wetC, wet) * (0.985 + 0.03 * bristle);
  float dp = dot(Np, L) / L.z;
  vec3 paint = alb * (0.8 + 0.2 * clamp(dp, -1.0, 3.2));
  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
  float nh = max(dot(Np, H), 0.0);
  float spec = pow(nh, mix(22.0, 70.0, wet)) * mix(0.07, 1.1, wet);
  // la ventana que se refleja en lo fresco: una banda suave que viaja por la pintura brillante
  vec2 R = Np.xy * 2.0 * Np.z;
  float band = exp(-pow((R.x * 0.9 + R.y * 0.45 + (sp.x - 0.5) * 0.3 - uEnv) / 0.13, 2.0));
  paint += vec3(1.0, 0.965, 0.9) * (spec + band * 0.42 * wet);
  paint += vec3(1.0, 0.94, 0.84) * pow(nh, 8.0) * 0.06 * (1.0 - wet); // brillo satinado, seco
  // el borde de la pintura, más fino, deja pasar un poco la pared
  paint = mix(paint, mix(paint, uWine * 1.4, 0.35), (1.0 - smoothstep(0.0, 0.35, body)) * 0.5);

  // sombra mínima del relieve sobre la pared
  vec2 sh = -vec2(L.x, -L.y) * (1.6 / uScale);
  float shadow = coverageAt(p + sh) * (1.0 - cov);
  wall *= 1.0 - 0.32 * shadow;

  vec3 col = mix(wall, paint, paintCov);
  col += (hash(frag + fract(uTime * 0.0)) - 0.5) * 0.022;        // grano fino, quieto
  col = mix(uWine, col, uFade);
  gl_FragColor = vec4(col, 1.0);
}
`;
