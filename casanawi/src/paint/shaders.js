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
// ——— De la pared al papel y a la fachada ———
uniform float uPaper;       // 0 = pared vino, 1 = papel crema (avanza como tinta que se expande)
uniform float uSignMix;     // 0 = logo pintado, 1 = el letrero del dibujo de la fachada
uniform float uDraw;        // 0..1: la fachada se dibuja (cada píxel tiene su momento en uFacadeT)
uniform float uFacadeOn;    // 1 mientras la fachada la pinta el shader (0 cuando la toma el SVG)
uniform float uSvgOver;     // opacidad del SVG que se funde encima al terminar (relevo sin salto)
uniform vec4 uFRect;        // fachada en unidades de logo (x, y, ancho, alto)
uniform vec4 uSignUv;       // caja del letrero dentro de la fachada (uv: x0, y0, x1, y1)
uniform sampler2D uFacade;  // tinta de la fachada (alfa)
uniform sampler2D uFacadeT; // momento en que llega la tinta (r)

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
  float rev = uBrush >= 0.9999 ? 1.0 : clamp((uBrush - tt) / uAA, 0.0, 1.0);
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
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; }
  return v;
}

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
  float shadow = uPaper >= 1.0 ? 0.0 : coverageAt(p + sh) * (1.0 - cov);
  wall *= 1.0 - 0.32 * shadow;

  // ——— Papel crema: llega desde el centro como tinta que se expande en el papel ———
  vec2 scr = css / (max(uRes.x, uRes.y) / uDpr);
  vec2 q = (css - uCenter) / (max(uRes.x, uRes.y) / uDpr);
  float paperAmt = 0.0;
  float inkAmt = 0.0;
  float wash = 0.0;
  float tide = 0.0;
  if (uPaper > 0.0 && uPaper < 1.0) {
    // forma amplia y orgánica + fibras finas del papel que absorben la tinta en el borde
    float shape = (fbm(q * 3.1 + 3.7) - 0.5) * 0.26 * (1.0 - 0.5 * uPaper);
    float fibre = (fbm(q * 17.0 + 11.3) - 0.5) * 0.035;
    float edge = uPaper * 1.12 - length(q * vec2(1.0, 0.92)) - shape - fibre + 0.02;
    paperAmt = smoothstep(0.0, 0.014, edge);
    // delante del papel, el vino se diluye hacia terracota (como pigmento que el agua aclara)
    wash = smoothstep(-0.17, 0.0, edge) * (1.0 - paperAmt);
    wash = wash * wash * (0.75 + 0.5 * (fbm(q * 7.0 + 1.9) - 0.5));
    // el oro se vuelve tinta un poco antes de que llegue el papel (nunca oro sobre crema)
    inkAmt = smoothstep(-0.09, -0.01, edge);
    // y en el borde queda una línea fina de pigmento, como el borde seco de una acuarela
    tide = exp(-pow((edge - 0.012) / 0.006, 2.0)) * paperAmt;
  } else if (uPaper >= 1.0) {
    paperAmt = 1.0;
    inkAmt = 1.0;
  }
  vec3 paperC = vec3(0.949, 0.910, 0.855);                        // #F2E8DA
  float fib = texture2D(uPlaster, scr * 9.0 + 0.21).r - 0.5;
  float fib2 = texture2D(uPlaster, scr * vec2(31.0, 3.0) + 0.6).r - 0.5;
  paperC *= 1.0 + fib * 0.035 + fib2 * 0.018;
  paperC *= 1.0 - 0.06 * smoothstep(0.35, 1.2, length((sp - 0.5) * vec2(1.0, 1.15)));
  vec3 inkC = vec3(0.290, 0.200, 0.157);                          // #4A3328
  vec3 terraC = vec3(0.722, 0.451, 0.369);                        // #B8735E
  // el oro se vuelve tinta sepia al llegar el papel: plano, sin relieve
  paint = mix(paint, inkC, inkAmt);
  float signCov = paintCov * (1.0 - uSignMix);
  wall = mix(wall, terraC * 0.92, clamp(wash * 0.62, 0.0, 1.0));
  wall = mix(wall, paperC, paperAmt);
  wall = mix(wall, mix(paperC, terraC, 0.55), tide * 0.45);
  vec3 col = mix(wall, paint, signCov);

  // ——— La fachada, en tinta, cada trazo a su tiempo ———
  vec2 fuv = (p - uFRect.xy) / uFRect.zw;
  if (uFacadeOn > 0.0 && fuv.x > 0.0 && fuv.y > 0.0 && fuv.x < 1.0 && fuv.y < 1.0) {
    float a = texture2D(uFacade, fuv).a;
    bool inSign = fuv.x > uSignUv.x && fuv.y > uSignUv.y && fuv.x < uSignUv.z && fuv.y < uSignUv.w;
    float reveal;
    float halo = 0.0;
    if (inSign) reveal = uSignMix;
    else {
      float t = texture2D(uFacadeT, fuv).r;
      reveal = smoothstep(t, t + 0.035, uDraw * 1.06);
      // en el frente la tinta aún está húmeda: un poco más oscura y corrida
      float ab = texture2D(uFacade, fuv, 2.5).a;
      halo = ab * reveal * (1.0 - reveal) * 1.6;
    }
    float ia = a * reveal * uFacadeOn * paperAmt;
    // relevo: el SVG (más nítido) entra encima con opacidad o; aquí se deja solo la tinta que falta,
    // para que la suma de las dos capas sea siempre la misma tinta (sin oscurecer ni aclarar)
    float oa = uSvgOver * ia;
    ia = oa >= 0.9999 ? 0.0 : 1.0 - (1.0 - ia) / (1.0 - oa);
    col = mix(col, inkC * 0.92, clamp(halo * 0.45 * uFacadeOn * paperAmt, 0.0, 1.0));
    col = mix(col, inkC, clamp(ia, 0.0, 1.0));
  }

  col += (hash(frag + fract(uTime * 0.0)) - 0.5) * 0.022;        // grano fino, quieto
  col = mix(uWine, col, uFade);
  gl_FragColor = vec4(col, 1.0);
}
`;
