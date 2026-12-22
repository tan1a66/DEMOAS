/* =============================================================================
   La Klave Dance · gl.js
   Scena 3D dietro il sito: una passeggiata in un bosco di bambù.
   Three.js r128 (+ BufferGeometryUtils). Nessuna build: codice leggibile.

   Comunica con index.html attraverso window.KLAVE:
     KLAVE.state  -> letto qui a ogni frame (scroll, colori del cielo, notte, mouse…)
     KLAVE.slots  -> elementi DOM dove agganciare le clave 3D e il medaglione
   Espone window.klaveHit(): un impulso a ogni colpo di clave della musica.
   ============================================================================= */
(function () {
  'use strict';

  var K = (window.KLAVE = window.KLAVE || {});
  var S = (K.state = K.state || {});
  var root = document.documentElement;

  function noGL(reason) {
    root.classList.add('no-gl');
    root.classList.remove('gl-on');
    if (reason) console.info('[La Klave] Sfondo senza WebGL: ' + reason);
  }

  if (!window.THREE) return noGL('three.js non caricato');
  if (!THREE.BufferGeometryUtils) return noGL('BufferGeometryUtils non caricato');

  var canvas = document.getElementById('gl');
  if (!canvas) return;

  // Prova WebGL prima di creare il renderer (evita errori rumorosi in console).
  var probe = document.createElement('canvas');
  var probeCtx = probe.getContext('webgl') || probe.getContext('experimental-webgl');
  if (!probeCtx) return noGL('WebGL non disponibile');
  var lose = probeCtx.getExtension('WEBGL_lose_context');
  if (lose) lose.loseContext();

  var MOBILE = Math.min(window.innerWidth, window.innerHeight) < 700 || matchMedia('(pointer: coarse)').matches;
  var Q = {
    canes: MOBILE ? 26 : 46, // canne nel corridoio
    far: MOBILE ? 34 : 70, // canne lontane (silhouette nella nebbia)
    radial: MOBILE ? 9 : 14, // segmenti radiali di ogni canna
    rays: MOBILE ? 7 : 13,
    flies: MOBILE ? 150 : 280,
    dpr: Math.min(window.devicePixelRatio || 1, MOBILE ? 1.5 : 1.75)
  };

  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    return noGL('creazione del contesto fallita');
  }
  renderer.setPixelRatio(Q.dpr);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.setClearColor(0x000000, 0);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.autoClear = false; // due passate: bosco, poi primo piano
  root.classList.add('gl-on');

  /* ---------------------------------------------------------------------------
     Utilità
     ------------------------------------------------------------------------ */
  function mulberry(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var rand = mulberry(20260706);
  function rr(a, b) { return a + (b - a) * rand(); }
  function pick(arr) { return arr[Math.floor(rand() * arr.length)]; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function damp(cur, target, lambda, dt) { return cur + (target - cur) * (1 - Math.exp(-lambda * dt)); }
  function makeCanvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  var maxAniso = renderer.capabilities.getMaxAnisotropy();
  function canvasTex(c, srgb) {
    var t = new THREE.CanvasTexture(c);
    if (srgb) t.encoding = THREE.sRGBEncoding;
    t.anisotropy = Math.min(8, maxAniso);
    return t;
  }

  /* ---------------------------------------------------------------------------
     Uniform condivisi: tempo, impulso della clave, vento, colori del cielo
     ------------------------------------------------------------------------ */
  var U = {
    uTime: { value: 0 },
    uPulse: { value: 0 },
    uFlutter: { value: 1 },
    uWind: { value: 0 },
    uNight: { value: 0 },
    uS1: { value: new THREE.Color('#ffe7aa') },
    uS2: { value: new THREE.Color('#e38a37') },
    uRes: { value: new THREE.Vector2(1, 1) }
  };

  // Ondeggiamento: la stessa funzione per canne, rametti e foglie, così tutto si muove insieme.
  var GLSL_SWAY = [
    'uniform float uTime;',
    'uniform float uWind;',
    'uniform float uPulse;',
    'attribute vec3 aSway;', // x: fase, y: altezza della canna, z: ampiezza in cima
    'vec2 bambooSway(float y) {',
    '  float k = clamp(y / aSway.y, 0.0, 1.0); k *= k;',
    '  float a = aSway.z * (1.0 + uWind * 2.2);',
    '  float sx = sin(uTime * 0.55 + aSway.x) + 0.35 * sin(uTime * 1.37 + aSway.x * 2.1);',
    '  float sz = cos(uTime * 0.43 + aSway.x * 1.7);',
    '  vec2 hit = vec2(sin(aSway.x * 7.0), cos(aSway.x * 5.0)) * uPulse * 0.05;',
    '  return (vec2(sx, sz * 0.6) * a + hit) * k;',
    '}'
  ].join('\n');

  // Le foglie fremono: spostamento lungo la normale, più forte verso la punta.
  var GLSL_FLUTTER = [
    'attribute float aLeaf;',
    'uniform float uFlutter;'
  ].join('\n');

  // Nebbia che prende il colore del cielo nel punto dello schermo: gli oggetti lontani
  // si sciolgono esattamente nel gradiente radiale del div#sky dietro il canvas.
  var GLSL_SKY = [
    'uniform vec3 uS1;',
    'uniform vec3 uS2;',
    'uniform vec2 uRes;',
    'vec3 skyAt(vec2 fc) {',
    '  vec2 p = fc / uRes; p.y = 1.0 - p.y;',
    '  vec2 d = (p - vec2(0.5, 0.45)) / vec2(0.5, 0.55);',
    '  return mix(uS1, uS2, clamp(length(d) / 1.41421, 0.0, 1.0));',
    '}'
  ].join('\n');
  var GLSL_FOG = [
    '#ifdef USE_FOG',
    '  float fogFactor = smoothstep(fogNear, fogFar, fogDepth);',
    '  gl_FragColor.rgb = mix(gl_FragColor.rgb, skyAt(gl_FragCoord.xy), fogFactor);',
    '#endif'
  ].join('\n');

  function patch(mat, key, opts) {
    opts = opts || {};
    mat.onBeforeCompile = function (sh) {
      for (var k in U) sh.uniforms[k] = U[k];
      var vs = sh.vertexShader;
      var fs = sh.fragmentShader;
      var head = '#include <common>\n';
      if (opts.sway) head += GLSL_SWAY + '\n';
      if (opts.flutter) head += GLSL_FLUTTER + '\n';
      vs = vs.replace('#include <common>', head);
      var body = 'vec3 transformed = vec3(position);\n';
      if (opts.sway) body += 'transformed.xz += bambooSway(position.y);\n';
      if (opts.flutter) {
        body +=
          'float fl = sin(uTime * 6.3 + aLeaf * 12.0 + uv.y * 4.0) * 0.6 + sin(uTime * 11.0 + aLeaf * 5.0) * 0.3;\n' +
          'transformed += objectNormal * fl * 0.032 * uv.y * uFlutter;\n';
      }
      vs = vs.replace('#include <begin_vertex>', body);
      fs = fs.replace('#include <common>', '#include <common>\n' + GLSL_SKY);
      fs = fs.replace('#include <fog_fragment>', GLSL_FOG);
      sh.vertexShader = vs;
      sh.fragmentShader = fs;
    };
    // r128 riusa i programmi in base a questa chiave: deve distinguere le varianti.
    mat.customProgramCacheKey = function () { return 'klave-' + key; };
    return mat;
  }

  /* ---------------------------------------------------------------------------
     Scena, camera, luci
     ------------------------------------------------------------------------ */
  var scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xffffff, MOBILE ? 9 : 11, MOBILE ? 40 : 50);

  var camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 140);

  var hemi = new THREE.HemisphereLight(0xffe7aa, 0x5a3a1a, 0.95);
  scene.add(hemi);
  var sun = new THREE.DirectionalLight(0xffe2a8, 1.6);
  scene.add(sun);
  scene.add(sun.target);
  var fill = new THREE.DirectionalLight(0xffb27a, 0.35); // controluce caldo dal fondo
  scene.add(fill);
  scene.add(fill.target);
  var lantern = new THREE.PointLight(0xffc06a, 0, 10, 2); // di notte: un alone caldo vicino a chi cammina
  scene.add(lantern);

  // Le clave e il medaglione vivono in una scena "in primo piano", disegnata dopo il bosco
  // con lo z-buffer pulito: così non vengono mai tagliati dal suolo o dalle canne.
  var overlay = new THREE.Scene();
  var hudCam = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 40);
  var oHemi = new THREE.HemisphereLight(0xffe7aa, 0x5a3a1a, 0.8);
  var oKey = new THREE.DirectionalLight(0xffe2a8, 1.4);
  oKey.position.set(-0.6, 1, 0.9);
  var oRim = new THREE.DirectionalLight(0xffb27a, 0.6);
  oRim.position.set(0.8, -0.2, -0.6);
  overlay.add(oHemi, oKey, oRim);

  // Mappa d'ambiente calda (riflessi del clearcoat e del bordo dorato).
  (function makeEnv() {
    var c = makeCanvas(512, 256), g = c.getContext('2d');
    var gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#fff3d6'); gr.addColorStop(0.42, '#ffd894'); gr.addColorStop(0.5, '#f0a95a');
    gr.addColorStop(0.62, '#6b4a22'); gr.addColorStop(1, '#2c1a0c');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
    var blobs = [[120, 70, 60], [330, 55, 45], [440, 90, 30]];
    blobs.forEach(function (b) {
      var r = g.createRadialGradient(b[0], b[1], 0, b[0], b[1], b[2]);
      r.addColorStop(0, 'rgba(255,255,240,1)'); r.addColorStop(1, 'rgba(255,240,200,0)');
      g.fillStyle = r; g.fillRect(0, 0, 512, 256);
    });
    for (var i = 0; i < 40; i++) { // canne scure tutt'intorno
      g.fillStyle = 'rgba(60,40,14,' + rr(0.25, 0.6) + ')';
      g.fillRect(rr(0, 512), 0, rr(2, 7), 160);
    }
    var tex = canvasTex(c, true);
    var pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromEquirectangular(tex).texture;
    overlay.environment = scene.environment;
    tex.dispose(); pm.dispose();
  })();

  /* ---------------------------------------------------------------------------
     Texture disegnate in canvas
     ------------------------------------------------------------------------ */
  // Un internodo di bambù: v=0 nodo in basso, v=1 nodo in alto (canvas: alto = v 1).
  function caneCanvas(tone, seed) {
    var r = mulberry(seed), W = 128, H = 512;
    var c = makeCanvas(W, H), g = c.getContext('2d');
    var gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, tone.dark); gr.addColorStop(0.1, tone.base); gr.addColorStop(0.55, tone.light);
    gr.addColorStop(0.9, tone.base); gr.addColorStop(1, tone.dark);
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    // fibre verticali
    for (var i = 0; i < 260; i++) {
      var x = r() * W, light = r() < 0.4;
      g.strokeStyle = light ? 'rgba(255,248,215,' + (0.05 + r() * 0.1) + ')' : 'rgba(60,40,10,' + (0.05 + r() * 0.12) + ')';
      g.lineWidth = 0.4 + r() * 1.3;
      g.beginPath(); g.moveTo(x, 0);
      g.bezierCurveTo(x + (r() - 0.5) * 3, H * 0.33, x + (r() - 0.5) * 3, H * 0.66, x + (r() - 0.5) * 2, H);
      g.stroke();
    }
    // macchioline
    for (i = 0; i < 90; i++) {
      g.fillStyle = 'rgba(' + (70 + r() * 40 | 0) + ',' + (40 + r() * 30 | 0) + ',10,' + (0.12 + r() * 0.3) + ')';
      g.beginPath(); g.ellipse(r() * W, r() * H, 0.6 + r() * 2.2, 1 + r() * 5, 0, 0, 7); g.fill();
    }
    // fascia chiara cerosa sotto il nodo (appena sotto v=1)
    var wax = g.createLinearGradient(0, 4, 0, 58);
    wax.addColorStop(0, 'rgba(255,252,236,0.62)'); wax.addColorStop(0.45, 'rgba(250,246,226,0.32)'); wax.addColorStop(1, 'rgba(250,246,226,0)');
    g.fillStyle = wax; g.fillRect(0, 4, W, 54);
    // anello scuro del nodo (attraversa il bordo, così il ripetersi è continuo)
    g.fillStyle = tone.node; g.fillRect(0, 0, W, 5); g.fillRect(0, H - 4, W, 4);
    g.fillStyle = 'rgba(255,240,200,0.35)'; g.fillRect(0, 5, W, 1.5); g.fillRect(0, H - 6, W, 1.5);
    return c;
  }
  function caneBumpCanvas() {
    var r = mulberry(7), W = 128, H = 512, c = makeCanvas(W, H), g = c.getContext('2d');
    g.fillStyle = '#808080'; g.fillRect(0, 0, W, H);
    for (var i = 0; i < 200; i++) {
      g.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.2)';
      g.lineWidth = 0.5 + r(); var x = r() * W;
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (r() - 0.5) * 2, H); g.stroke();
    }
    var n = g.createLinearGradient(0, 0, 0, 14); n.addColorStop(0, '#ffffff'); n.addColorStop(1, 'rgba(128,128,128,0)');
    g.fillStyle = n; g.fillRect(0, 0, W, 14);
    g.fillStyle = '#ffffff'; g.fillRect(0, H - 4, W, 4);
    return c;
  }
  // Foglia lanceolata: base in basso, punta in alto, nervatura centrale, punta ingiallita.
  function leafCanvas() {
    var W = 64, H = 256, c = makeCanvas(W, H), g = c.getContext('2d');
    g.beginPath();
    g.moveTo(W / 2, H - 2);
    g.bezierCurveTo(W * 0.02, H * 0.86, W * 0.02, H * 0.5, W / 2, 1);
    g.bezierCurveTo(W * 0.98, H * 0.5, W * 0.98, H * 0.86, W / 2, H - 2);
    g.closePath();
    var gr = g.createLinearGradient(0, H, 0, 0);
    gr.addColorStop(0, '#5f8a2c'); gr.addColorStop(0.55, '#7aa23a'); gr.addColorStop(0.82, '#9bab3e');
    gr.addColorStop(0.93, '#c9b04c'); gr.addColorStop(1, '#b98c34');
    g.fillStyle = gr; g.fill();
    g.save(); g.clip();
    var side = g.createLinearGradient(0, 0, W, 0);
    side.addColorStop(0, 'rgba(30,50,10,0.35)'); side.addColorStop(0.5, 'rgba(255,255,200,0.08)'); side.addColorStop(1, 'rgba(30,50,10,0.35)');
    g.fillStyle = side; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(40,70,15,0.25)'; g.lineWidth = 0.7;
    for (var i = 1; i < 6; i++) { // nervature parallele
      var off = i * 4.2;
      g.beginPath(); g.moveTo(W / 2 - off, H); g.quadraticCurveTo(W / 2 - off * 0.9, H * 0.4, W / 2, 6); g.stroke();
      g.beginPath(); g.moveTo(W / 2 + off, H); g.quadraticCurveTo(W / 2 + off * 0.9, H * 0.4, W / 2, 6); g.stroke();
    }
    g.restore();
    g.strokeStyle = 'rgba(235,240,170,0.85)'; g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(W / 2, H - 2); g.lineTo(W / 2, 8); g.stroke();
    return c;
  }
  function groundCanvas() {
    var r = mulberry(99), W = 256, H = 256, c = makeCanvas(W, H), g = c.getContext('2d');
    g.fillStyle = '#6f4b25'; g.fillRect(0, 0, W, H);
    var cols = ['#86592a', '#9a6c36', '#62411f', '#a8813f', '#7a5126', '#8d6633'];
    for (var i = 0; i < 420; i++) {
      var x = r() * W, y = r() * H, a = r() * Math.PI;
      for (var dx = -1; dx <= 1; dx++) for (var dy = -1; dy <= 1; dy++) { // ripetizione senza cuciture
        g.save(); g.translate(x + dx * W, y + dy * H); g.rotate(a);
        g.fillStyle = cols[i % cols.length]; g.globalAlpha = 0.28 + r() * 0.4;
        g.beginPath(); g.ellipse(0, 0, 1.6 + r() * 2, 6 + r() * 8, 0, 0, 7); g.fill();
        g.restore();
      }
    }
    return c;
  }
  // Palissandro per le clave: venatura lungo v.
  function rosewoodCanvas() {
    var r = mulberry(5), W = 64, H = 512, c = makeCanvas(W, H), g = c.getContext('2d');
    var gr = g.createLinearGradient(0, 0, W, 0);
    gr.addColorStop(0, '#3d1309'); gr.addColorStop(0.5, '#6a2614'); gr.addColorStop(1, '#3d1309');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (var i = 0; i < 70; i++) {
      var x = r() * W;
      g.strokeStyle = r() < 0.5 ? 'rgba(20,4,2,' + (0.25 + r() * 0.4) + ')' : 'rgba(170,80,45,' + (0.15 + r() * 0.25) + ')';
      g.lineWidth = 0.5 + r() * 2.5;
      g.beginPath(); g.moveTo(x, 0);
      for (var y = 0; y <= H; y += 32) g.lineTo(x + Math.sin(y * 0.02 + i) * 3 + (r() - 0.5) * 1.5, y);
      g.stroke();
    }
    return c;
  }

  var tones = [
    { name: 'dorato', base: '#d8b25a', light: '#ecd387', dark: '#a9803a', node: '#6d5420' },
    { name: 'ambra', base: '#c9873a', light: '#e2a957', dark: '#93581f', node: '#5a3412' },
    { name: 'verdeoro', base: '#b6ad4c', light: '#d2c873', dark: '#857a2c', node: '#565018' },
    { name: 'verde', base: '#8faa3e', light: '#b3c665', dark: '#61782a', node: '#3f5018' }
  ];
  var bumpTex = canvasTex(caneBumpCanvas(), false);
  bumpTex.wrapS = bumpTex.wrapT = THREE.RepeatWrapping;

  var caneMats = tones.map(function (t, i) {
    var map = canvasTex(caneCanvas(t, 31 + i * 17), true);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    var m = new THREE.MeshPhysicalMaterial({
      map: map, bumpMap: bumpTex, bumpScale: 0.012,
      roughness: 0.42, metalness: 0, clearcoat: 0.85, clearcoatRoughness: 0.22, envMapIntensity: 0.8
    });
    return patch(m, 'cane', { sway: true });
  });

  /* ---------------------------------------------------------------------------
     Geometrie del bambù
     ------------------------------------------------------------------------ */
  var LOCAL_T = [0, 0.02, 0.05, 0.1, 0.22, 0.4, 0.6, 0.78, 0.9, 0.965, 0.99];

  // Profilo per LatheGeometry: nodo in rilievo, leggera strozzatura sopra, canna un po' gonfia.
  function caneGeometry(H, R, nodes, radial) {
    var pts = [], vs = [], seg = H / nodes;
    for (var i = 0; i < nodes; i++) {
      for (var j = 0; j < LOCAL_T.length; j++) {
        var t = LOCAL_T[j], y = i * seg + t * seg;
        var r = R * (1 - 0.34 * (y / H));
        var k;
        if (t === 0) k = 1.085;
        else if (t < 0.03) k = 1.045;
        else if (t < 0.07) k = 0.97;
        else if (t > 0.98) k = 1.0;
        else k = 0.985 + 0.035 * Math.sin(Math.PI * t);
        pts.push(new THREE.Vector2(r * k, y));
        vs.push(i + t);
      }
    }
    var rt = R * 0.66;
    pts.push(new THREE.Vector2(rt * 1.08, H)); vs.push(nodes);
    pts.push(new THREE.Vector2(rt * 0.55, H + 0.02)); vs.push(nodes + 0.02);
    pts.push(new THREE.Vector2(0.001, H + 0.03)); vs.push(nodes + 0.03);
    var geo = new THREE.LatheGeometry(pts, radial);
    var uv = geo.attributes.uv, n = pts.length;
    for (var a = 0; a <= radial; a++) {
      for (var b = 0; b < n; b++) uv.setXY(a * n + b, (a / radial) * 2, vs[b]);
    }
    return geo;
  }

  function addAttr(geo, name, size, values) {
    var count = geo.attributes.position.count, arr = new Float32Array(count * size);
    for (var i = 0; i < count; i++) for (var j = 0; j < size; j++) arr[i * size + j] = values[j];
    geo.setAttribute(name, new THREE.BufferAttribute(arr, size));
    return geo;
  }

  // Foglia: striscia 3×(ROWS+1) piegata a V sulla nervatura e incurvata verso il basso.
  var LEAF_ROWS = MOBILE ? 4 : 5;
  function leafGeometry(L, W, droop) {
    var pos = [], uvs = [], idx = [];
    for (var j = 0; j <= LEAF_ROWS; j++) {
      var t = j / LEAF_ROWS, y = L * t, z = -droop * t * t;
      for (var i = 0; i < 3; i++) {
        var u = i / 2, x = (u - 0.5) * W;
        pos.push(x, y, z + (i === 1 ? W * 0.18 : 0));
        uvs.push(u, t);
      }
    }
    for (j = 0; j < LEAF_ROWS; j++) {
      for (i = 0; i < 2; i++) {
        var a = j * 3 + i, b = a + 1, c = a + 3, d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  var UP = new THREE.Vector3(0, 1, 0);
  var tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpV = new THREE.Vector3();

  var caneGeos = [[], [], [], []], twigGeos = [], leafGeos = [];
  var leafTints = [[1, 1, 1], [0.82, 0.95, 0.7], [1.1, 1.02, 0.78], [0.9, 1, 0.85], [1.18, 1.05, 0.7]];

  function addLeaf(origin, dir, sway, size) {
    var L = rr(0.36, 0.56) * size, W = L * rr(0.17, 0.22);
    var geo = leafGeometry(L, W, L * rr(0.12, 0.3));
    var y = dir.clone().normalize();
    var x = new THREE.Vector3().crossVectors(UP, y);
    if (x.lengthSq() < 1e-4) x.set(1, 0, 0);
    x.normalize().applyAxisAngle(y, rr(-0.6, 0.6));
    var z = new THREE.Vector3().crossVectors(x, y).normalize();
    tmpM.makeBasis(x, y, z).setPosition(origin);
    geo.applyMatrix4(tmpM);
    addAttr(geo, 'aSway', 3, sway);
    addAttr(geo, 'aLeaf', 1, [rand() * 10]);
    var tint = pick(leafTints), v = rr(0.85, 1.08);
    addAttr(geo, 'color', 3, [tint[0] * v, tint[1] * v, tint[2] * v]);
    leafGeos.push(geo);
  }

  function addCane(x, z, toneIdx, H, R, leafy) {
    var nodes = Math.round(H / rr(0.95, 1.35));
    var geo = caneGeometry(H, R, nodes, Q.radial);
    var sway = [rand() * 6.283, H, rr(0.1, 0.24) * (H / 11)];
    // leggera inclinazione verso l'esterno del corridoio
    var lean = new THREE.Euler(rr(-0.05, 0.05), 0, -Math.sign(x || 1) * rr(0.0, 0.07));
    var m = new THREE.Matrix4().makeRotationFromEuler(lean).setPosition(x, -0.25, z);
    geo.applyMatrix4(m);
    addAttr(geo, 'aSway', 3, sway);
    caneGeos[toneIdx].push(geo);
    if (!leafy) return;

    // rametti dai nodi alti, con ciuffi di 4-7 foglie
    var seg = H / nodes, first = Math.floor(nodes * (MOBILE ? 0.5 : 0.42));
    for (var n = first; n < nodes; n++) {
      var count = rand() < 0.65 ? 1 : 2;
      if (MOBILE && rand() < 0.3) count = 0;
      for (var c = 0; c < count; c++) {
        var base = new THREE.Vector3(0, n * seg + seg * 0.02, 0).applyMatrix4(m);
        var ang = rand() * Math.PI * 2;
        var tilt = rr(0.45, 0.95); // angolo sopra l'orizzontale
        var dir = new THREE.Vector3(Math.cos(ang) * Math.cos(tilt), Math.sin(tilt), Math.sin(ang) * Math.cos(tilt));
        var len = rr(0.35, 0.95) * (1 - 0.3 * (n / nodes));
        var tg = new THREE.CylinderGeometry(R * 0.11, R * 0.2, len, 4, 1, true);
        tg.translate(0, len / 2, 0);
        tmpQ.setFromUnitVectors(UP, dir);
        tmpM.makeRotationFromQuaternion(tmpQ).setPosition(base);
        tg.applyMatrix4(tmpM);
        addAttr(tg, 'aSway', 3, sway);
        twigGeos.push(tg);

        var tip = base.clone().addScaledVector(dir, len);
        var leaves = 4 + Math.floor(rand() * 4);
        for (var l = 0; l < leaves; l++) {
          var spread = (l / (leaves - 1) - 0.5) * 2.2 + rr(-0.25, 0.25);
          var ld = dir.clone().applyAxisAngle(UP, spread * 0.9);
          ld.y = rr(-0.95, -0.25); // le foglie di bambù pendono
          ld.normalize();
          var at = tip.clone().addScaledVector(dir, -rr(0, 0.18) * len);
          addLeaf(at, ld, sway, rr(0.85, 1.15));
        }
      }
    }
  }

  // Corridoio: ciuffi di canne su entrambi i lati, da z=+12 a z=-74.
  (function buildGrove() {
    var placed = 0, side = rand() < 0.5 ? -1 : 1, z = 12;
    var xMin = MOBILE ? 1.35 : 2.1, xSpread = MOBILE ? 3.4 : 4.8;
    var step = 86 / (Q.canes / 2.7);
    while (placed < Q.canes) {
      var cx = side * (xMin + Math.pow(rand(), 1.4) * xSpread);
      var clump = Math.min(Q.canes - placed, 2 + Math.floor(rand() * 3));
      var toneBase = Math.floor(rand() * 4);
      for (var i = 0; i < clump; i++) {
        var a = rand() * Math.PI * 2, d = rr(0.12, 0.55);
        var x = cx + Math.cos(a) * d, zz = z + Math.sin(a) * d;
        if (Math.abs(x) < xMin * 0.85) x = side * xMin * 0.85;
        var tone = rand() < 0.7 ? toneBase : Math.floor(rand() * 4);
        addCane(x, zz, tone, rr(9, 14), rr(0.07, 0.12), true);
        placed++;
      }
      side = rand() < 0.78 ? -side : side;
      z -= step * rr(0.6, 1.25);
    }
  })();

  function merge(list) { return THREE.BufferGeometryUtils.mergeBufferGeometries(list); } // va chiamata sulla classe
  var world = new THREE.Group();
  scene.add(world);

  caneGeos.forEach(function (list, i) {
    if (!list.length) return;
    var mesh = new THREE.Mesh(merge(list), caneMats[i]);
    mesh.frustumCulled = false;
    world.add(mesh);
    list.forEach(function (g) { g.dispose(); });
  });

  var twigMat = patch(new THREE.MeshStandardMaterial({ color: 0x8c8a38, roughness: 0.7 }), 'twig', { sway: true });
  var twigs = new THREE.Mesh(merge(twigGeos), twigMat);
  twigs.frustumCulled = false;
  world.add(twigs);

  var leafTex = canvasTex(leafCanvas(), true);
  var leafMat = patch(new THREE.MeshStandardMaterial({
    map: leafTex, alphaTest: 0.5, side: THREE.DoubleSide, vertexColors: true, roughness: 0.62, envMapIntensity: 0.6
  }), 'leaf', { sway: true, flutter: true });
  var leaves = new THREE.Mesh(merge(leafGeos), leafMat);
  leaves.frustumCulled = false;
  world.add(leaves);
  twigGeos.forEach(function (g) { g.dispose(); });
  leafGeos.forEach(function (g) { g.dispose(); });

  // Canne lontane: silhouette leggere che danno profondità al bosco.
  (function farGrove() {
    var list = [];
    for (var i = 0; i < Q.far; i++) {
      var endWall = i < Q.far * 0.25;
      var x = endWall ? rr(-12, 12) : (rand() < 0.5 ? -1 : 1) * rr(MOBILE ? 6 : 8, 20);
      var z = endWall ? rr(-78, -96) : rr(14, -90);
      var H = rr(11, 17), R = rr(0.06, 0.11);
      var g = new THREE.CylinderGeometry(R * 0.7, R, H, 6, 1, true);
      g.translate(x, H / 2 - 0.2, z);
      addAttr(g, 'aSway', 3, [rand() * 6.28, H, rr(0.1, 0.25)]);
      list.push(g);
    }
    var m = patch(new THREE.MeshLambertMaterial({ color: 0x8b7a3a }), 'far', { sway: true });
    var mesh = new THREE.Mesh(merge(list), m);
    mesh.frustumCulled = false;
    world.add(mesh);
  })();

  // Suolo di foglie secche
  var groundTex = canvasTex(groundCanvas(), true);
  groundTex.wrapS = groundTex.wrapT = THREE.RepeatWrapping;
  groundTex.repeat.set(14, 34);
  var ground = new THREE.Mesh(
    new THREE.PlaneGeometry(70, 170),
    patch(new THREE.MeshStandardMaterial({ map: groundTex, roughness: 1, color: 0xb8a088 }), 'ground')
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, 0, -35);
  world.add(ground);

  /* ---------------------------------------------------------------------------
     Raggi di luce (piani additivi) e lucciole (Points additivi)
     ------------------------------------------------------------------------ */
  var raysMat = new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uColor: { value: new THREE.Color('#fff0c4') }, uOpacity: { value: 0.5 } },
    vertexShader: [
      'attribute float aPhase;',
      'uniform float uTime;',
      'varying vec2 vUv;',
      'varying float vA;',
      'void main() {',
      '  vUv = uv;',
      '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
      '  float d = -mv.z;',
      '  vA = smoothstep(1.5, 7.0, d) * (1.0 - smoothstep(26.0, 50.0, d));',
      '  vA *= 0.55 + 0.45 * sin(uTime * 0.33 + aPhase * 6.2831);',
      '  gl_Position = projectionMatrix * mv;',
      '}'
    ].join('\n'),
    fragmentShader: [
      'uniform vec3 uColor;',
      'uniform float uOpacity;',
      'varying vec2 vUv;',
      'varying float vA;',
      'void main() {',
      '  float x = abs(vUv.x - 0.5) * 2.0;',
      '  float beam = pow(1.0 - x, 2.4);',
      '  float fall = smoothstep(0.0, 0.4, vUv.y) * smoothstep(1.0, 0.62, vUv.y);',
      '  float a = beam * fall * vA * uOpacity;',
      '  gl_FragColor = vec4(uColor * a, a);',
      '}'
    ].join('\n'),
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneFactor,
    side: THREE.DoubleSide
  });
  (function buildRays() {
    var list = [];
    for (var i = 0; i < Q.rays; i++) {
      var w = rr(1.0, 3.2), h = rr(15, 20);
      var g = new THREE.PlaneGeometry(w, h);
      g.rotateZ(rr(-0.48, -0.3));
      g.rotateY(rr(-0.25, 0.25));
      g.translate(rr(-4.5, 4.5), h * 0.36, 10 - (i + rr(0, 0.8)) * (82 / Q.rays));
      addAttr(g, 'aPhase', 1, [rand()]);
      list.push(g);
    }
    var mesh = new THREE.Mesh(merge(list), raysMat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    world.add(mesh);
  })();

  var fliesMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: U.uTime, uPulse: U.uPulse, uNight: U.uNight,
      uScale: { value: 30 }, uColor: { value: new THREE.Color('#ffd27a') }
    },
    vertexShader: [
      'attribute float aPhase;',
      'attribute float aSize;',
      'uniform float uTime;',
      'uniform float uPulse;',
      'uniform float uNight;',
      'uniform float uScale;',
      'varying float vA;',
      'void main() {',
      '  vec3 p = position;',
      '  float t = uTime * 0.35 + aPhase * 6.2831;',
      '  p.x += sin(t * 1.3) * 0.35 + sin(t * 0.7 + aPhase * 3.0) * 0.2;',
      '  p.y += sin(t * 0.9 + aPhase * 5.0) * 0.28;',
      '  p.z += cos(t * 1.1) * 0.35;',
      '  vec4 mv = modelViewMatrix * vec4(p, 1.0);',
      '  float d = max(-mv.z, 0.1);',
      '  float blink = 0.3 + 0.7 * pow(0.5 + 0.5 * sin(uTime * (1.1 + aPhase * 1.7) + aPhase * 40.0), 3.0);',
      '  vA = blink * (0.5 + 0.5 * uNight + uPulse * 0.9);',
      '  vA *= smoothstep(0.6, 2.2, d) * (1.0 - smoothstep(24.0, 44.0, d));',
      '  gl_PointSize = aSize * uScale * (1.0 + uNight * 1.35 + uPulse * 0.8) / d;',
      '  gl_Position = projectionMatrix * mv;',
      '}'
    ].join('\n'),
    fragmentShader: [
      'uniform vec3 uColor;',
      'varying float vA;',
      'void main() {',
      '  float d = length(gl_PointCoord - 0.5) * 2.0;',
      '  float glow = exp(-d * d * 5.0) * 0.65;',
      '  float core = smoothstep(0.28, 0.0, d);',
      '  float a = (glow + core) * vA;',
      '  if (a < 0.004) discard;',
      '  gl_FragColor = vec4(uColor * a + vec3(core * vA * 0.25), a);',
      '}'
    ].join('\n'),
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneFactor
  });
  (function buildFlies() {
    var n = Q.flies, pos = new Float32Array(n * 3), ph = new Float32Array(n), sz = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      pos[i * 3] = rr(-6, 6);
      pos[i * 3 + 1] = rr(0.3, 4.8);
      pos[i * 3 + 2] = rr(12, -74);
      ph[i] = rand();
      sz[i] = rr(1.4, 3.3);
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1));
    g.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
    var pts = new THREE.Points(g, fliesMat);
    pts.frustumCulled = false;
    pts.renderOrder = 3;
    world.add(pts);
  })();

  /* ---------------------------------------------------------------------------
     Clave 3D di palissandro (agganciate allo slot accanto all'orario)
     ------------------------------------------------------------------------ */
  var rosewood = canvasTex(rosewoodCanvas(), true);
  rosewood.wrapS = rosewood.wrapT = THREE.RepeatWrapping;
  var claveMat = new THREE.MeshPhysicalMaterial({
    map: rosewood, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 1.1, fog: false
  });
  function claveStick() {
    var pts = [], L = 1.1, R = 0.105, n = 24;
    for (var i = 0; i <= 6; i++) { // estremità arrotondata
      var a = (i / 6) * Math.PI / 2;
      pts.push(new THREE.Vector2(Math.sin(a) * R * 0.92, -L + (1 - Math.cos(a)) * R * 0.9));
    }
    for (i = 1; i < n; i++) {
      var y = -L + R + (i / n) * (2 * L - 2 * R), q = y / L;
      pts.push(new THREE.Vector2(R * (1 - 0.1 * q * q), y));
    }
    for (i = 0; i <= 6; i++) {
      a = (i / 6) * Math.PI / 2;
      pts.push(new THREE.Vector2(Math.cos(a) * R * 0.92, L - R * 0.9 + Math.sin(a) * R * 0.9));
    }
    pts[pts.length - 1].x = 0.001;
    return new THREE.LatheGeometry(pts, 28);
  }
  // Due clave incrociate a X (come nel logo), separate in profondità: a ogni colpo
  // la clave davanti scende sull'altra e si toccano nel punto d'incrocio (assi a 2 raggi).
  var clave = new THREE.Group();
  var claveInner = new THREE.Group();
  var stickGeo = claveStick();
  var stickA = new THREE.Mesh(stickGeo, claveMat);
  stickA.rotation.z = Math.PI / 2 - 0.42;
  var pivotB = new THREE.Group();
  var stickB = new THREE.Mesh(stickGeo, claveMat);
  stickB.rotation.z = Math.PI / 2 + 0.42;
  pivotB.add(stickB);
  claveInner.add(stickA, pivotB);
  clave.add(claveInner);
  clave.visible = false;
  overlay.add(clave);
  var CLAVE_REST = 0.62, CLAVE_HIT = 0.212; // distanza in z della clave B: a riposo / al contatto

  /* ---------------------------------------------------------------------------
     Medaglione del logo (agganciato allo slot nel footer)
     ------------------------------------------------------------------------ */
  var medal = new THREE.Group();
  var medalFace = makeCanvas(1024, 1024);
  function drawFallbackFace(ctx) {
    var g = ctx.createRadialGradient(512, 440, 40, 512, 512, 512);
    g.addColorStop(0, '#fff4dc'); g.addColorStop(1, '#ecd2a0');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 1024, 1024);
    ctx.fillStyle = '#2a1608'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '230px "Bebas Neue", Impact, sans-serif'; ctx.fillText('LA KLAVE', 512, 470);
    ctx.fillStyle = '#b3175c'; ctx.font = '120px "Bebas Neue", Impact, sans-serif'; ctx.fillText('DANCE', 512, 610);
  }
  var faceTex = canvasTex(medalFace, true);
  (function loadLogo() {
    var ctx = medalFace.getContext('2d');
    drawFallbackFace(ctx);
    faceTex.needsUpdate = true;
    var img = new Image();
    img.onload = function () {
      var c2 = makeCanvas(1024, 1024), x = c2.getContext('2d', { willReadFrequently: true });
      var g = x.createRadialGradient(512, 440, 40, 512, 512, 512);
      g.addColorStop(0, '#fff4dc'); g.addColorStop(1, '#ecd2a0');
      x.fillStyle = g; x.fillRect(0, 0, 1024, 1024);
      x.drawImage(img, 0, 0, 1024, 1024);
      try {
        x.getImageData(0, 0, 1, 1); // da file:// il canvas risulta "tainted": si tiene il volto di riserva
        ctx.drawImage(c2, 0, 0);
        faceTex.needsUpdate = true;
      } catch (e) { /* resta il volto disegnato */ }
    };
    img.src = (K.logoSrc || 'logo.webp');
  })();
  (function buildMedal() {
    var T = 0.16;
    var geo = new THREE.CylinderGeometry(1, 1, T, 96, 1);
    geo.rotateX(Math.PI / 2); // facce verso la camera (+z) e dietro (-z)
    var p = geo.attributes.position, nrm = geo.attributes.normal, uv = geo.attributes.uv;
    for (var i = 0; i < p.count; i++) { // UV delle facce dalla posizione: il logo si legge dritto
      var nz = nrm.getZ(i);
      if (nz > 0.9) uv.setXY(i, p.getX(i) * 0.5 + 0.5, p.getY(i) * 0.5 + 0.5);
      else if (nz < -0.9) uv.setXY(i, -p.getX(i) * 0.5 + 0.5, p.getY(i) * 0.5 + 0.5);
    }
    var gold = new THREE.MeshStandardMaterial({ color: 0xe0a94a, metalness: 1, roughness: 0.26, envMapIntensity: 1.4, fog: false });
    var face = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.5, metalness: 0.05, envMapIntensity: 0.5, fog: false });
    // gruppi della CylinderGeometry: 0 lato, 1 faccia superiore (ora +z), 2 faccia inferiore (ora -z)
    var disc = new THREE.Mesh(geo, [gold, face, face]);
    var rim = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.085, 18, 120), gold);
    var rimBack = rim.clone();
    rim.position.z = T / 2; rimBack.position.z = -T / 2;
    medal.add(disc, rim, rimBack);
  })();
  medal.visible = false;
  overlay.add(medal);

  // Posiziona un oggetto figlio della camera sopra un elemento DOM (in spazio camera).
  var slotInfo = { clave: { w: 2.35, h: 1.6 }, medal: { w: 2.25, h: 2.25 } };
  function placeOnSlot(obj, el, dist, fit) {
    if (!el) { obj.visible = false; return 0; }
    var r = el.getBoundingClientRect(), vh = window.innerHeight, vw = window.innerWidth;
    if (r.width < 2 || r.bottom < -vh * 0.25 || r.top > vh * 1.25) { obj.visible = false; return 0; }
    var cx = ((r.left + r.width / 2) / vw) * 2 - 1;
    var cy = -(((r.top + r.height / 2) / vh) * 2 - 1);
    var halfH = Math.tan((camera.fov * Math.PI) / 360) * dist;
    var worldPerPx = (2 * halfH) / vh;
    obj.position.set(cx * halfH * camera.aspect, cy * halfH, -dist);
    obj.scale.setScalar(Math.min((r.width * worldPerPx) / fit.w, (r.height * worldPerPx) / fit.h));
    obj.visible = true;
    return clamp(1 - Math.abs(cy) * 0.9, 0, 1); // quanto è al centro dello schermo
  }

  /* ---------------------------------------------------------------------------
     Impulso dalla musica
     ------------------------------------------------------------------------ */
  var pulse = 0, strike = 0;
  window.klaveHit = function () {
    if (S.reduced) return;
    pulse = 1;
    strike = 1;
  };

  /* ---------------------------------------------------------------------------
     Loop
     ------------------------------------------------------------------------ */
  var Z0 = 9.5, Z1 = -58;
  var cam = { z: Z0 + 5, mx: 0, my: 0, wind: 0, intro: 0 };
  var lastZ = cam.z;
  var colA = new THREE.Color(), colB = new THREE.Color(), colTmp = new THREE.Color();
  var moon = new THREE.Color('#9fb2ff'), white = new THREE.Color('#ffffff');
  var nightPurple = new THREE.Color('#4a3a7a');
  var lookAt = new THREE.Vector3();
  var t0 = performance.now(), last = t0, frozenTime = 14.0;
  var needs = true;

  function resize() {
    var w = window.innerWidth, h = window.innerHeight;
    // su telefono la barra dell'indirizzo cambia l'altezza a ogni scroll: si ignorano i piccoli salti
    if (MOBILE && resize.w === w && Math.abs(resize.h - h) < 140) return;
    resize.w = w; resize.h = h;
    camera.aspect = w / h;
    camera.fov = w / h < 0.8 ? 64 : 50;
    camera.updateProjectionMatrix();
    hudCam.aspect = camera.aspect;
    hudCam.fov = camera.fov;
    hudCam.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    renderer.getDrawingBufferSize(U.uRes.value);
    fliesMat.uniforms.uScale.value = Q.dpr * h * 0.026;
    needs = true;
  }
  window.addEventListener('resize', resize);
  resize();

  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    var reduced = !!S.reduced;

    var p = clamp(S.progress || 0, 0, 1);
    var entered = !!S.entered;
    var mx = reduced ? 0 : S.mx || 0, my = reduced ? 0 : S.my || 0;

    // fuori dal reduced-motion si disegna sempre; altrimenti solo quando cambia qualcosa
    var state = p.toFixed(4) + '|' + (S.s1 || '') + (S.s2 || '') + '|' + entered + '|' + window.innerWidth;
    if (reduced && !needs && state === frame.lastState && !S.dirty) return;
    frame.lastState = state;
    S.dirty = false;
    needs = false;

    var time = reduced ? frozenTime : (now - t0) / 1000;
    U.uTime.value = time;

    // camera: lo scroll la porta avanti nel bosco
    // ingresso: nello splash lo sguardo sale verso le chiome, entrando scende nel corridoio
    cam.intro = reduced ? (entered ? 1 : 0) : damp(cam.intro, entered ? 1 : 0, 1.1, dt);
    var targetZ = Z0 + (Z1 - Z0) * p + (1 - cam.intro) * 3.5;
    cam.z = reduced ? targetZ : damp(cam.z, targetZ, 3.0, dt);
    cam.mx = damp(cam.mx, mx, 2.5, dt);
    cam.my = damp(cam.my, my, 2.5, dt);
    var speed = Math.abs(cam.z - lastZ) / Math.max(dt, 1e-3);
    lastZ = cam.z;
    cam.wind = reduced ? 0 : damp(cam.wind, clamp(speed / 14, 0, 1), 2.0, dt);
    U.uWind.value = cam.wind;

    var cx = Math.sin(cam.z * 0.085) * 0.45 + cam.mx * 0.4;
    var cy = 1.7 + Math.sin(cam.z * 0.13) * 0.12 - cam.my * 0.2;
    camera.position.set(cx, cy, cam.z);
    var rise = (1 - cam.intro) * (1 - cam.intro);
    lookAt.set(cx * 0.35 + cam.mx * 0.9, cy + 0.6 - cam.my * 0.45 + rise * 2.6, cam.z - 9);
    camera.lookAt(lookAt);

    // colori del cielo e luce della sezione
    var night = clamp(S.night || 0, 0, 1);
    U.uNight.value = night;
    if (S.s1) U.uS1.value.set(S.s1);
    if (S.s2) U.uS2.value.set(S.s2);
    colA.copy(U.uS1.value);
    colB.copy(U.uS2.value);

    pulse = reduced ? 0 : pulse * Math.exp(-dt * 5.5);
    strike = reduced ? 0 : strike * Math.exp(-dt * 9);
    U.uPulse.value = pulse;
    U.uFlutter.value = 1 + pulse * 2.6 + cam.wind * 1.2;

    colTmp.copy(colA).lerp(white, 0.35).lerp(moon, night * 0.85);
    sun.color.copy(colTmp);
    sun.intensity = (1.55 - night * 1.15) + pulse * 1.1;
    sun.position.set(cx - 7, 13, cam.z + 5);
    sun.target.position.set(cx + 2, 0, cam.z - 12);
    fill.color.copy(colB).lerp(white, 0.2);
    fill.intensity = 0.4 - night * 0.2 + pulse * 0.3;
    fill.position.set(cx + 3, 4, cam.z - 30);
    fill.target.position.set(cx, 2, cam.z);
    hemi.color.copy(colA).lerp(nightPurple, night * 0.7);
    hemi.groundColor.set(0x5a3a1a).lerp(nightPurple, night * 0.6);
    hemi.intensity = 0.95 - night * 0.6 + pulse * 0.35;
    lantern.intensity = night * 0.55 + pulse * night * 0.9;
    lantern.position.set(cx + 0.6, cy + 0.4, cam.z - 2.5);

    var env = 0.8 - night * 0.55;
    for (var i = 0; i < caneMats.length; i++) caneMats[i].envMapIntensity = env;
    leafMat.envMapIntensity = env * 0.7;

    raysMat.uniforms.uOpacity.value = (0.5 * (1 - night) + pulse * 0.25 * (1 - night)) * (MOBILE ? 0.8 : 1);
    raysMat.uniforms.uColor.value.copy(colA).lerp(white, 0.45);
    fliesMat.uniforms.uColor.value.set('#ffd27a').lerp(white, pulse * 0.4);

    // clave accanto all'orario
    var slots = K.slots || {};
    var vis = placeOnSlot(clave, slots.clave, 6, slotInfo.clave);
    if (clave.visible) {
      clave.rotation.set(0.38 + Math.sin(time * 0.6) * 0.08 - cam.my * 0.25, -0.55 + Math.sin(time * 0.4) * 0.2 + cam.mx * 0.45, 0.04);
      clave.position.y += Math.sin(time * 1.1) * 0.06;
      clave.scale.multiplyScalar(0.92 + vis * 0.08 + pulse * 0.04);
      pivotB.position.z = CLAVE_REST + (CLAVE_HIT - CLAVE_REST) * strike;
      pivotB.rotation.y = 0.22 * (1 - strike); // il polso ruota mentre colpisce
    }
    // medaglione nel footer
    var vm = placeOnSlot(medal, slots.medal, 7, slotInfo.medal);
    if (medal.visible) {
      medal.rotation.set(-cam.my * 0.45 + Math.sin(time * 0.5) * 0.06, Math.sin(time * 0.42) * 0.55 + cam.mx * 0.6, 0);
      medal.scale.multiplyScalar(1 + pulse * 0.05 * vm);
    }

    // luci del primo piano: seguono il colore della sezione, ma non scendono mai al buio
    oHemi.color.copy(hemi.color); oHemi.groundColor.copy(hemi.groundColor);
    oHemi.intensity = 0.75 + pulse * 0.3;
    oKey.color.copy(colA).lerp(white, 0.5);
    oKey.intensity = 1.35 + pulse * 0.9;
    oRim.color.copy(colB).lerp(white, 0.3);

    renderer.clear();
    renderer.render(scene, camera);
    if (clave.visible || medal.visible) {
      renderer.clearDepth();
      renderer.render(overlay, hudCam);
    }
  }
  requestAnimationFrame(frame);

  canvas.addEventListener('webglcontextlost', function (e) {
    e.preventDefault();
    noGL('contesto WebGL perso');
  });

  K.gl = { renderer: renderer, scene: scene, camera: camera, clave: clave, medal: medal, quality: Q };
})();
