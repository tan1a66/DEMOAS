// L'edificio di Enekén sul bastione della storia, ricostruito dal video della visita e dalle foto dello studio.
// Fuori: due piani in cemento a vista gettato in casseri di tavole verticali, con le colature; sulla strada il
// bovindo d'angolo con le veneziane, la finestrella, il portone grigio a listelli con le punte, l'ingresso
// rientrato con le palme e le piante che spuntano dal parapetto. Sul fianco: il vetrocemento 4 × 5 con la finestra
// sopra e la lampada tonda, la scala in cemento con il parapetto a gradoni (parte più indietro e sale fino alla
// porta sotto la pensilina di lamiera), la grata grigia sotto la scala con le sue ante, la finestra con la grata
// bianca, il finestrone a quattro vetri e una finestrella.
// Il magazzino-taller non si vede: si entra dal retro, da un'apertura nascosta dietro la scala.
// Dentro, piano terra: il taller (lamiera e lucernari, scaffali pieni di ceppi, pali, la parete degli attrezzi con
// la mola gialla, il ceppo con la testa scolpita, la "I" di ferro arrugginito, segatura).
// Dentro, piano di sopra: l'ufficio sotto il tetto a falde, con l'oblò tondo sul fondo e gli scaffali zincati pieni
// di plastici (sui ripiani centrali, i progetti: si toccano), il lungo tavolo chiaro con le sedie bianche, le finestre
// con le veneziane e le piante; una vetrata a capanna con i telai bianchi separa la sala davanti, con il tavolo tondo
// di legno, la lampada di carta, la credenza scura e la scrivania di vetro accanto al bovindo.
// Coordinate del disegno dello studio (courtyard.js → studioPoint), prima dello specchio finale (a fine file):
// facciata su z = -4.65, fondo su z = -15.4, x da -4 a 4; la scala sta sul fianco x < -4.
// Ogni oggetto ha z < -3.36: così passa nel gruppo dello studio.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { patch } from './core.js';
import { OBRAS } from './obras.js';

export const BLD = { zF: -4.65, zB: -15.4, x: 4, t: 0.3, y1: 3.6, eave: 6.5, ridge: 8.2, yP: 8.6 };
export const EXT_STAIR = { x: -4.6, w: 1.2, z0: -6.5, z1: -11.9, n: 18 };   // fuori, lungo il fianco
export const UP_DOOR = { z0: -13.1, z1: -12.2, y1: 5.8 };                  // in cima alla scala
export const SHED = { x0: -4.6, x1: 4.6, z0: -15.6, z1: -23.6, h0: 4.0, h1: 4.6 };   // il taller: un capannone dietro

const canvasTex = (w, h, draw, repeat) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
};
const rectPath = (P, a0, b0, a1, b1) => { P.moveTo(a0, b0); P.lineTo(a1, b0); P.lineTo(a1, b1); P.lineTo(a0, b1); P.lineTo(a0, b0); return P; };

export function buildOffice({ add, group, chukum }) {
  const first = group.children.length;   // per lo specchio finale
  const { zF, zB, x: XW, t: T, y1: Y1, eave: YE, ridge: YR, yP: YP } = BLD;
  const X0 = -XW + T, X1 = XW - T, ZF = zF - T, ZB = zB + T;   // facce interne
  const box = (w, h, d, m, x, y, z, o) => { const b = add(new THREE.BoxGeometry(w, h, d), m, o); b.position.set(x, y, z); return b; };
  const plane = (w, h, m, x, y, z, ry = 0, o = { cast: false }) => { const p = add(new THREE.PlaneGeometry(w, h), m, o); p.position.set(x, y, z); p.rotation.y = ry; return p; };
  const std = (key, o, extra = {}) => patch(new THREE.MeshStandardMaterial(o), { key, reveal: true, ...extra });
  // le geometrie disegnate con le z assolute vanno «ancorate» dentro l'edificio (posizione con z < -3.36),
  // altrimenti non passano nel gruppo dello studio
  const anchor = (m) => { m.geometry.translate(0, 0, 10); m.position.z -= 10; return m; };
  const ceilY = (x) => YE + (1 - Math.min(1, Math.abs(x) / X1)) * (YR - 0.02 - YE);   // altezza del soffitto a falde

  // ---------------------------------------------------------------- materiali
  // cemento a vista: tavole verticali di ~15 cm, ognuna con il suo tono, giunti appena scuri
  const mConc = patch(new THREE.MeshStandardMaterial({ color: new THREE.Color('#bdb4a7'), roughness: 0.93, envMapIntensity: 0.45 }), {
    key: 'concreteBoards', reveal: true, tri: { scale: 0.35, normal: 0.5, amount: 0.35, mean: 0.42 }, mottle: 0.3,
    fragNormal: `{ vec3 nw = normalize(cross(dFdx(vWPos), dFdy(vWPos)));
      if (abs(nw.y) < 0.5) {
        vec2 tg = normalize(vec2(-nw.z, nw.x));
        float s = dot(vWPos.xz, tg) * 6.5, id = floor(s), f = fract(s);
        float tone = 0.92 + 0.13 * eHash12(vec2(id, 7.0));
        float seam = 1.0 - 0.16 * (1.0 - smoothstep(0.0, 0.07, f));
        float grain = 0.95 + 0.08 * eNoise3(vec3(s * 0.25, vWPos.y * 5.0, id));
        float drip = 1.0 - 0.07 * smoothstep(0.55, 0.8, eNoise3(vec3(s * 0.6, vWPos.y * 0.6, 3.0)));
        diffuseColor.rgb *= tone * seam * grain * drip;
      } }`,
  });
  const mPlaster = chukum('#a88a73', 'officePlaster', { tri: 0.3, normal: 0.35, mottle: 0.32, rough: 0.94, gobo: false });
  const mCeil = chukum('#cdbfae', 'officeCeil', { tri: 0.3, normal: 0.2, mottle: 0.2, rough: 0.95, gobo: false });
  const mSteel = std('steel', { color: 0x1a1714, roughness: 0.45, metalness: 0.6 });
  const mGalv = std('galv', { color: 0xa4a7a5, roughness: 0.42, metalness: 0.65 });
  const mAlu = std('alu', { color: 0xcfd2d2, roughness: 0.35, metalness: 0.7 });
  const mBlue = std('blueFrame', { color: 0x3d6c9c, roughness: 0.5, metalness: 0.3 });
  const mGrey = std('greyMetal', { color: 0x7b746b, roughness: 0.6, metalness: 0.45 });
  const mRust = chukum('#7a3e1f', 'rust', { tri: 2.2, normal: 0.9, mottle: 0.5, rough: 0.85, gobo: false });
  const mBark = chukum('#5d3a22', 'bark', { tri: 2.2, normal: 1.4, mottle: 0.5, rough: 0.9, gobo: false });
  const mEnd = chukum('#cda57a', 'logEnd', { tri: 2.5, normal: 0.6, mottle: 0.3, rough: 0.8, gobo: false });
  const mLight = chukum('#d8b68e', 'lightWood', { tri: 1.8, normal: 0.6, mottle: 0.3, rough: 0.7, gobo: false });
  const mWood = chukum('#7a4a2c', 'woodIn', { tri: 1.2, normal: 0.4, mottle: 0.35, rough: 0.5, gobo: false });
  const mPly = chukum('#b8946a', 'plywood', { tri: 1.6, normal: 0.3, mottle: 0.25, rough: 0.8, gobo: false });
  const mWhite = chukum('#ece7dc', 'modelWhite', { tri: 3, normal: 0.2, mottle: 0.08, rough: 0.9, gobo: false });
  const mGreen = std('crate', { color: 0x2d6a4c, roughness: 0.55 });
  const mYellow = std('grinder', { color: 0xe6b81e, roughness: 0.45 });
  const mBlack = std('blackChair', { color: 0x161412, roughness: 0.6 });
  const mBlueSofa = std('sofaBlue', { color: 0x2f5f86, roughness: 0.9 });
  const mGlass = std('glassWin', { color: 0x0a0d0d, roughness: 0.05, envMapIntensity: 1.6, transparent: true, opacity: 0.28, depthWrite: false }, { grain: false });
  const mDeskGlass = std('glassDesk', { color: 0x223030, roughness: 0.05, envMapIntensity: 1.4, transparent: true, opacity: 0.45, depthWrite: false }, { grain: false });
  const mLantern = std('lantern', { color: 0xfff6ea, emissive: 0xfff0dc, emissiveIntensity: 0.9, roughness: 1 }, { grain: false });
  const mSky = std('skylight', { color: 0xf4f1ea, emissive: 0xf4f1ea, emissiveIntensity: 1.4, roughness: 1 }, { grain: false });
  const mFloorT = std('tallerFloor', { color: 0x8a7f72, roughness: 0.95 }, {
    mottle: 0.35,
    fragNormal: `{ float d = smoothstep(0.42, 0.7, eNoise3(vWPos * 1.6)) * 0.8 + 0.2 * smoothstep(0.5, 0.65, eNoise3(vWPos * 9.0));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.6, 0.44, 0.29), clamp(d, 0.0, 0.65)); }`,
  });
  // texture disegnate: lamiera ondulata, veneziane, vetrocemento, cementine, disegni
  const corrT = (rx, ry) => canvasTex(64, 8, (g, w) => {
    const gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, '#6f7271'); gr.addColorStop(0.25, '#a9acaa'); gr.addColorStop(0.5, '#8a8d8c'); gr.addColorStop(0.75, '#5d605f'); gr.addColorStop(1, '#6f7271');
    g.fillStyle = gr; g.fillRect(0, 0, w, 8);
  }, [rx, ry]);
  const mCorrWall = std('corrWall', { map: corrT(28, 1), roughness: 0.55, metalness: 0.45 });
  const mCorrCeil = std('corrCeil', { map: corrT(36, 1), roughness: 0.6, metalness: 0.4, side: THREE.DoubleSide });
  const blindsT = canvasTex(8, 64, (g) => { for (let y = 0; y < 64; y += 4) { g.fillStyle = '#f3f1ea'; g.fillRect(0, y, 8, 3); g.fillStyle = '#b9b6ae'; g.fillRect(0, y + 3, 8, 1); } }, [1, 10]);
  const mBlinds = std('blinds', { map: blindsT, roughness: 0.8, side: THREE.DoubleSide });
  const gbT = canvasTex(64, 64, (g) => {
    g.fillStyle = '#9ea5a4'; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const gr = g.createRadialGradient(16 + i * 32, 16 + j * 32, 2, 16 + i * 32, 16 + j * 32, 16);
      gr.addColorStop(0, '#eef3f1'); gr.addColorStop(1, '#bcc6c4'); g.fillStyle = gr; g.fillRect(i * 32 + 2, j * 32 + 2, 28, 28);
    }
  }, [3, 8]);
  const mGlassBlock = std('glassBlock', { map: gbT, roughness: 0.2, envMapIntensity: 0.8 });
  const frostT = canvasTex(32, 64, (g) => { g.fillStyle = '#d9dedb'; g.fillRect(0, 0, 32, 64); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(4, 4, 24, 56); });
  const mFrost = std('frost', { map: frostT, roughness: 0.3 });
  const tilesT = canvasTex(64, 64, (g) => {
    g.fillStyle = '#c29a78'; g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#9b6f52'; g.fillRect(12, 12, 40, 40);
    g.fillStyle = '#b48a69'; g.fillRect(20, 20, 24, 24);
    g.strokeStyle = 'rgba(70,45,30,0.35)'; g.lineWidth = 2; g.strokeRect(0, 0, 64, 64);
  }, [(X1 - X0) * 3.2, (ZF - ZB) * 3.2]);
  const mTiles = std('cementTiles', { map: tilesT, roughness: 0.6, envMapIntensity: 0.45 }, { mottle: 0.18 });
  const sketchT = (seed) => canvasTex(192, 256, (g, w, h) => {
    let s = seed * 9301 + 49297; const R = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    g.fillStyle = '#f1ece1'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(55,50,46,0.8)'; g.lineWidth = 1.2;
    for (let i = 0; i < 6; i++) { const x = 15 + R() * 120, y = 20 + R() * 180, ww = 30 + R() * 60, hh = 20 + R() * 60; g.strokeRect(x, y, ww, hh); }
    g.beginPath(); for (let k = 0; k < 8; k++) { g.moveTo(20, 30 + k * 26); g.lineTo(170, 30 + k * 26); } g.globalAlpha = 0.25; g.stroke(); g.globalAlpha = 1;
  });

  // materiali in più dalle foto
  const mShade = std('shade', { color: 0x2a2420, roughness: 0.5, metalness: 0.4, side: THREE.DoubleSide });
  const mFrame = chukum('#1c1612', 'frame', { tri: 1, normal: 0.2, mottle: 0.1, rough: 0.6, gobo: false });
  const tl = new THREE.TextureLoader();
  const photoMat = (url, aspect) => {
    const t = tl.load(url, (tx) => {
      const ia = tx.image.width / tx.image.height;
      if (ia > aspect) { tx.repeat.set(aspect / ia, 1); tx.offset.set((1 - aspect / ia) / 2, 0); }
      else { tx.repeat.set(1, ia / aspect); tx.offset.set(0, (1 - ia / aspect) / 2); }
    });
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return std('print', { map: t, roughness: 0.85, envMapIntensity: 0.25 });
  };
  const mWhiteF = std('whiteFrame', { color: 0xe9e8e3, roughness: 0.45, metalness: 0.35 });
  const mDarkGlass = std('darkGlass', { color: 0x2c3534, roughness: 0.08, envMapIntensity: 1.2 });
  const mTerrazzo = chukum('#d3cbbe', 'terrazzo', { tri: 2.6, normal: 0.25, mottle: 0.25, rough: 0.45, gobo: false });
  const mDarkWood = chukum('#3f2a1e', 'darkWood', { tri: 1.2, normal: 0.3, mottle: 0.3, rough: 0.5, gobo: false });
  const mShelfWood = chukum('#5d3d28', 'shelfWood', { tri: 1.4, normal: 0.3, mottle: 0.3, rough: 0.6, gobo: false });
  const mOrange = std('crateOrange', { color: 0xd4552a, roughness: 0.55 });
  const mAcrylic = std('acrylic', { color: 0xe9f1f1, roughness: 0.05, envMapIntensity: 1.3, transparent: true, opacity: 0.18, depthWrite: false }, { grain: false });
  const mWater = std('waterBottle', { color: 0x7fb6d6, roughness: 0.1, transparent: true, opacity: 0.55, depthWrite: false }, { grain: false });
  const mLeaf = std('leafy', { color: 0x557f36, roughness: 0.7, side: THREE.DoubleSide });
  const mPalm = std('palmLeaf', { color: 0x4e7a32, roughness: 0.75, side: THREE.DoubleSide });
  const mPot = chukum('#a65a37', 'pot', { tri: 1, normal: 0.4, mottle: 0.3, rough: 0.9, gobo: false });
  const mOcul = std('oculus', { color: 0xf4f6f4, emissive: 0xf1f3ef, emissiveIntensity: 1.3, roughness: 1 }, { grain: false });
  const gb45 = canvasTex(64, 64, (g) => {
    g.fillStyle = '#c9ccc6'; g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#7f8a88'; g.fillRect(4, 4, 56, 56);
    const gr = g.createRadialGradient(32, 32, 6, 32, 32, 26); gr.addColorStop(0, '#5b6766'); gr.addColorStop(0.75, '#93a09e'); gr.addColorStop(1, '#6c7877');
    g.fillStyle = gr; g.beginPath(); g.arc(32, 32, 24, 0, Math.PI * 2); g.fill();
  }, [4, 5]);
  const mGlassBlock45 = std('glassBlock45', { map: gb45, roughness: 0.15, envMapIntensity: 0.9 });
  // cementine chiare con il quadratino scuro (foto dell'ufficio)
  const tilesT2 = canvasTex(64, 64, (g) => {
    g.fillStyle = '#c6bcae'; g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#76685b'; g.fillRect(24, 26, 16, 12);
    g.strokeStyle = 'rgba(90,75,60,0.35)'; g.lineWidth = 2; g.strokeRect(0, 0, 64, 64);
  }, [(X1 - X0) * 3.3, (ZF - ZB) * 3.3]);
  const mTiles2 = std('officeTiles', { map: tilesT2, roughness: 0.45, envMapIntensity: 0.55 }, { mottle: 0.15 });
  const artT = canvasTex(96, 120, (g) => {   // il quadro con la sedia arancio su fondo verde-azzurro
    g.fillStyle = '#2f5d63'; g.fillRect(0, 0, 96, 120);
    g.fillStyle = '#e08a3a'; g.fillRect(30, 50, 36, 8); g.fillRect(30, 30, 6, 64); g.fillRect(60, 30, 6, 64); g.fillRect(30, 30, 36, 6);
  });
  const mArt = std('artChair', { map: artT, roughness: 0.8 });

  // ---------------------------------------------------------------- l'edificio: muri, solai, tetto
  // facciata su strada: piano terra pieno; sopra il bovindo d'angolo e la finestrella
  box(2 * XW, Y1, T, mConc, 0, Y1 / 2, zF - T / 2);
  const WC = { x0: 0.6, y0: 4.4, y1: 6.4, z1: -6.6 };   // bovindo (fronte e fianco destro)
  const WS = { x0: -1.6, x1: -0.8, y0: 5.2, y1: 6.0 };  // finestrella su strada
  {
    const sh = new THREE.Shape();
    sh.moveTo(-XW, Y1); sh.lineTo(WC.x0, Y1); sh.lineTo(WC.x0, YP); sh.lineTo(-XW, YP); sh.lineTo(-XW, Y1);
    sh.holes.push(rectPath(new THREE.Path(), WS.x0, WS.y0, WS.x1, WS.y1));
    const g = add(new THREE.ExtrudeGeometry(sh, { depth: T, bevelEnabled: false }), mConc);
    g.position.set(0, 0, zF - T);
  }
  box(XW - WC.x0, WC.y0 - Y1, T, mConc, (WC.x0 + XW) / 2, (Y1 + WC.y0) / 2, zF - T / 2);
  box(XW - WC.x0, YP - WC.y1, T, mConc, (WC.x0 + XW) / 2, (WC.y1 + YP) / 2, zF - T / 2);
  // fianco destro (lato del lungo tavolo): pieno, tranne il bovindo
  box(T, Y1, zF - zB, mConc, XW - T / 2, Y1 / 2, (zF + zB) / 2);
  box(T, YP - Y1, WC.z1 - zB, mConc, XW - T / 2, (Y1 + YP) / 2, (WC.z1 + zB) / 2);
  box(T, WC.y0 - Y1, zF - WC.z1, mConc, XW - T / 2, (Y1 + WC.y0) / 2, (zF + WC.z1) / 2);
  box(T, YP - WC.y1, zF - WC.z1, mConc, XW - T / 2, (WC.y1 + YP) / 2, (zF + WC.z1) / 2);
  // fianco della scala: un'unica lastra con le aperture (vetrocemento + finestra, finestrella, finestrone,
  // finestra con la grata, porta in cima alla scala)
  const U = UP_DOOR;
  const SIDE = {
    gb: [-6.2, 0.25, -5.4, 2.2], small: [-6.8, 5.0, -6.0, 5.8], big: [-11.1, 4.3, -8.9, 6.1],
    grille: [-11.95, 4.3, -11.3, 5.6], door: [U.z0, Y1, U.z1, U.y1],
  };
  const sideHoles = (sh, keys) => keys.forEach((k) => { const [a0, b0, a1, b1] = SIDE[k]; sh.holes.push(rectPath(new THREE.Path(), a0, b0, a1, b1)); });
  {
    const sh = new THREE.Shape();
    sh.moveTo(zF, 0); sh.lineTo(zB, 0); sh.lineTo(zB, YP); sh.lineTo(zF, YP); sh.lineTo(zF, 0);
    sideHoles(sh, ['gb', 'small', 'big', 'grille', 'door']);
    const g = new THREE.ExtrudeGeometry(sh, { depth: T, bevelEnabled: false }); g.rotateY(-Math.PI / 2);
    anchor(add(g, mConc)).position.x = -XW + T;
  }
  // fondo: l'apertura nascosta del magazzino (piano terra) e l'oblò (in alto, nella capanna)
  const OC = { y: 7.6, r: 0.42 };
  {
    const sh = new THREE.Shape();
    sh.moveTo(-XW, 0); sh.lineTo(XW, 0); sh.lineTo(XW, YP); sh.lineTo(-XW, YP); sh.lineTo(-XW, 0);
    const o = new THREE.Path(); o.absarc(0, OC.y, OC.r, 0, Math.PI * 2, true); sh.holes.push(o);
    add(new THREE.ExtrudeGeometry(sh, { depth: T, bevelEnabled: false, curveSegments: 40 }), mConc).position.set(0, 0, zB);
  }
  // solaio intermedio, tetto piano (sopra il soffitto a falde), cornice del cassero
  box(X1 - X0, 0.25, ZF - ZB, mConc, 0, Y1 - 0.125, (ZF + ZB) / 2);
  box(2 * XW, 0.2, zF - zB, mConc, 0, YR + 0.12, (zF + zB) / 2);
  box(2 * XW + 0.02, 0.06, 0.04, mConc, 0, Y1, zF + 0.01, { cast: false });

  // ---------------------------------------------------------------- su strada
  // bovindo: cornice sporgente, veneziane, vetro, telaio scuro
  for (const y of [WC.y0 - 0.07, WC.y1 + 0.07]) {
    box(XW - WC.x0 + 0.4, 0.14, 0.4, mConc, (WC.x0 + XW + 0.4) / 2, y, zF + 0.2);
    box(0.4, 0.14, zF - WC.z1, mConc, XW + 0.2, y, (zF + WC.z1) / 2);
  }
  box(0.14, WC.y1 - WC.y0 + 0.28, 0.4, mConc, WC.x0 - 0.07, (WC.y0 + WC.y1) / 2, zF + 0.2);
  box(0.4, WC.y1 - WC.y0 + 0.28, 0.14, mConc, XW + 0.2, (WC.y0 + WC.y1) / 2, WC.z1 - 0.07);
  plane(XW - WC.x0, (WC.y1 - WC.y0) * 0.8, mBlinds, (WC.x0 + XW) / 2, WC.y1 - (WC.y1 - WC.y0) * 0.4, zF - T / 2, 0);
  plane(zF - WC.z1, (WC.y1 - WC.y0) * 0.8, mBlinds, XW - T / 2, WC.y1 - (WC.y1 - WC.y0) * 0.4, (zF + WC.z1) / 2, Math.PI / 2);
  plane(XW - WC.x0, WC.y1 - WC.y0, mGlass, (WC.x0 + XW) / 2, (WC.y0 + WC.y1) / 2, zF - 0.05).renderOrder = 3;
  plane(zF - WC.z1, WC.y1 - WC.y0, mGlass, XW - 0.05, (WC.y0 + WC.y1) / 2, (zF + WC.z1) / 2, Math.PI / 2).renderOrder = 3;
  for (const x of [WC.x0 + 0.03, (WC.x0 + XW) / 2]) box(0.05, WC.y1 - WC.y0, 0.06, mSteel, x, (WC.y0 + WC.y1) / 2, zF - 0.03, { cast: false });
  box(0.06, WC.y1 - WC.y0, 0.06, mSteel, XW - 0.03, (WC.y0 + WC.y1) / 2, zF - 0.03, { cast: false });
  // finestrella su strada (telaio bianco)
  for (const [w, h, x, y] of [[0.86, 0.05, -1.2, WS.y0], [0.86, 0.05, -1.2, WS.y1], [0.05, 0.86, WS.x0, 5.6], [0.05, 0.86, WS.x1, 5.6]]) box(w, h, 0.07, mWhiteF, x, y, zF - 0.06, { cast: false });
  plane(0.8, 0.8, mDarkGlass, -1.2, 5.6, zF - 0.12);
  // ingresso rientrato con la porta scura, sotto il bovindo; le palme davanti
  for (const x of [1.0, 3.4]) box(0.2, 2.75, 0.55, mConc, x, 1.375, zF + 0.27);
  box(2.6, 0.3, 0.55, mConc, 2.2, 2.9, zF + 0.27);
  plane(1.1, 2.3, mGrey, 2.0, 1.15, zF + 0.01);
  for (let i = 0; i < 8; i++) box(0.02, 2.2, 0.02, mSteel, 1.5 + i * 0.14, 1.15, zF + 0.02, { cast: false });
  // portone grigio a listelli con le punte
  {
    const gx0 = -3.9, gx1 = -0.3, gh = 2.55;
    box(gx1 - gx0, gh, 0.05, mGrey, (gx0 + gx1) / 2, gh / 2, zF + 0.06);
    for (let x = gx0 + 0.09; x < gx1; x += 0.18) box(0.03, gh, 0.03, mSteel, x, gh / 2, zF + 0.1, { cast: false });
    for (let x = gx0 + 0.06; x < gx1; x += 0.12) { const sp = add(new THREE.ConeGeometry(0.025, 0.12, 6), mSteel, { cast: false }); sp.position.set(x, gh + 0.06, zF + 0.07); }
  }
  // palme e piante grasse davanti all'ingresso, e le piante che spuntano dal parapetto
  const frond = (x, y, z, n, len, droop, seed) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + seed, tilt = 0.5 + 0.5 * ((i * 7) % 3) / 2;
      const l = add(new THREE.PlaneGeometry(0.22, len), mPalm, { cast: false });
      l.position.set(x + Math.cos(a) * len * 0.42, y + len * 0.32 * Math.cos(tilt), z + Math.sin(a) * len * 0.42);
      l.rotation.set(0, -a + Math.PI / 2, 0); l.rotateX(droop * tilt);
    }
  };
  frond(1.6, 0.35, -3.85, 11, 1.4, 0.9, 0.2); frond(2.9, 0.3, -4.05, 9, 1.2, 1.0, 1.1); frond(2.2, 0.25, -3.55, 8, 0.9, 1.1, 2.0);
  for (let i = 0; i < 6; i++) { const b = add(new THREE.IcosahedronGeometry(0.32 + (i % 3) * 0.08, 0), mLeaf); b.position.set(1.4 + i * 0.45, YP + 0.18, -5.0 - (i % 2) * 0.35); }
  // lampade tonde nere
  const lampDisc = (x, y, z, ry) => { const l = add(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 28), mSteel, { cast: false }); l.rotation.x = Math.PI / 2; l.rotation.y = ry; l.position.set(x, y, z); };
  lampDisc(0.75, 2.6, zF + 0.04, 0);
  lampDisc(-XW - 0.04, 2.55, -4.95, Math.PI / 2);
  lampDisc(-XW - 0.04, 5.35, -8.3, Math.PI / 2);

  // ---------------------------------------------------------------- il fianco della scala: dettagli delle foto
  // vetrocemento 4 × 5 e, sopra, la finestra col telaio bianco e il vetro scuro
  {
    const [a0, b0, a1, b1] = SIDE.gb, zc = (a0 + a1) / 2, w = a1 - a0;
    plane(w, 1.0, mGlassBlock45, -XW + 0.12, b0 + 0.5, zc, -Math.PI / 2);
    for (const [ww, hh, yy, zz] of [[0.05, b1 - b0, (b0 + b1) / 2, a0], [0.05, b1 - b0, (b0 + b1) / 2, a1], [w, 0.05, b0 + 1.05, zc], [w, 0.05, b1, zc], [w, 0.05, b0, zc]]) box(0.08, hh, ww === 0.05 ? 0.05 : ww, mWhiteF, -XW - 0.01, yy, zz, { cast: false });
    plane(w - 0.1, 0.8, mDarkGlass, -XW + 0.1, b0 + 1.48, zc, -Math.PI / 2);
    box(0.03, 0.14, 0.09, mSteel, -XW - 0.02, 1.35, a1 + 0.35, { cast: false });   // il citofono
  }
  // finestrella, finestrone a quattro vetri (con le veneziane dentro), finestra con la grata bianca
  const winFrame = (k, cols, rows, glass) => {
    const [a0, b0, a1, b1] = SIDE[k], zc = (a0 + a1) / 2, w = a1 - a0, h = b1 - b0;
    for (let c = 0; c <= cols; c++) box(0.07, h, 0.05, mWhiteF, -XW - 0.02, (b0 + b1) / 2, a0 + (c / cols) * w, { cast: false });
    for (let r = 0; r <= rows; r++) box(0.07, 0.05, w, mWhiteF, -XW - 0.02, b0 + (r / rows) * h, zc, { cast: false });
    plane(w, h, glass, -XW + 0.08, (b0 + b1) / 2, zc, -Math.PI / 2);
  };
  winFrame('small', 1, 1, mDarkGlass);
  winFrame('big', 2, 2, mGlass);
  plane(SIDE.big[2] - SIDE.big[0], (SIDE.big[3] - SIDE.big[1]) * 0.75, mBlinds, -XW + 0.2, SIDE.big[3] - (SIDE.big[3] - SIDE.big[1]) * 0.37, (SIDE.big[0] + SIDE.big[2]) / 2, -Math.PI / 2);
  winFrame('grille', 4, 6, mGlass);
  // la porta dell'ufficio: telaio chiaro, anta aperta contro lo spigolo interno
  {
    const [a0, , a1, b1] = SIDE.door;
    for (const zz of [a0, a1]) box(0.1, b1 - Y1, 0.06, mWhiteF, -XW - 0.02, (Y1 + b1) / 2, zz);
    box(0.1, 0.06, a1 - a0, mWhiteF, -XW - 0.02, b1, (a0 + a1) / 2);
    box(a1 - a0 - 0.04, b1 - Y1 - 0.05, 0.04, mWhiteF, X0 + (a1 - a0) / 2, (Y1 + b1) / 2, a0 - 0.03, { cast: false });
  }
  // la pensilina di lamiera sopra la porta: falda appena inclinata verso fuori, due mensole a triangolo, due luci
  {
    const [a0, , a1] = SIDE.door, zc = (a0 + a1) / 2, d = 1.55, L = (a1 - a0) + 1.1, yT = 6.55;
    const roof = box(d, 0.035, L, mGrey, -XW - d / 2, yT, zc, { cast: true }); roof.rotation.z = 0.12;
    for (let k = 0; k < 9; k++) box(d, 0.02, 0.025, mSteel, -XW - d / 2, yT + 0.03, zc - L / 2 + 0.1 + k * (L - 0.2) / 8, { cast: false }).rotation.z = 0.12;
    for (const zz of [zc - L / 2 + 0.12, zc + L / 2 - 0.12]) {
      box(d, 0.05, 0.05, mSteel, -XW - d / 2, yT - 0.06, zz, { cast: false }).rotation.z = 0.12;
      const dx = d - 0.1, dy = 0.75, len = Math.hypot(dx, dy);
      const st = box(len, 0.05, 0.05, mSteel, -XW - dx / 2, yT - 0.06 - dy / 2, zz, { cast: false });
      st.rotation.z = Math.atan2(dy, -dx) + Math.PI;   // dal muro (in basso) al bordo esterno (in alto)
    }
    for (const zz of [zc - 0.35, zc + 0.35]) { const b = add(new THREE.SphereGeometry(0.05, 10, 8), mLantern, { cast: false }); b.position.set(-XW - 0.35, yT - 0.12, zz); }
  }

  // ---------------------------------------------------------------- la scala esterna in cemento
  {
    const { x, w, z0, z1, n } = EXT_STAIR, run = (z0 - z1) / n, rise = Y1 / n;
    const xo = x - w / 2;   // bordo esterno (verso il vuoto)
    for (let k = 0; k < n; k++) {
      const top = (k + 1) * rise, zc = z0 - (k + 0.5) * run;
      box(w, 0.38, run + 0.002, mConc, x, top - 0.19, zc);                       // gradino e soletta
      box(0.16, 1.33, run + 0.002, mConc, xo - 0.08, top - 0.38 + 0.665, zc);      // parapetto a gradoni
    }
    const LZ1 = z1, LZ0 = U.z0 - 0.2;
    box(w, 0.38, LZ1 - LZ0, mConc, x, Y1 - 0.19, (LZ0 + LZ1) / 2);
    box(0.16, 1.33, LZ1 - LZ0, mConc, xo - 0.08, Y1 - 0.38 + 0.665, (LZ0 + LZ1) / 2);
    box(w + 0.16, 1.33, 0.16, mConc, x - 0.08, Y1 - 0.38 + 0.665, LZ0 - 0.08);
    box(0.3, Y1 - 0.38, 0.3, mConc, xo + 0.15, (Y1 - 0.38) / 2, LZ0 + 0.15);
    // la grata grigia sotto la scala, con le ante (serrature e maniglie)
    const M = 62;
    for (let i = 0; i < M; i++) {
      const zz = z0 - 0.05 - (i + 0.5) * ((z0 - LZ0 - 0.1) / M);
      const under = Math.max(0.05, Math.min(Y1 - 0.38, ((z0 - zz) / (z0 - z1)) * Y1 - 0.38));
      box(0.03, under, 0.07, mGrey, xo + 0.05, under / 2, zz, { cast: false });
    }
    box(0.04, Y1 - 0.4, 0.06, mSteel, xo + 0.03, (Y1 - 0.4) / 2, -10.2, { cast: false });
    for (const zz of [-9.0, -11.3]) box(0.06, 0.12, 0.05, mSteel, xo + 0.02, 1.1, zz, { cast: false });
  }

  // ---------------------------------------------------------------- il taller: il capannone dietro l'edificio (nascosto)
  // colonne d'acciaio, tetto di lamiera a una falda con i lucernari, il fianco lungo chiuso in lamiera, sul fondo la
  // lamiera in basso e la gelosia di mattoni in alto; il lato della scala è aperto (si entra da lì)
  const SH = SHED, SZC = (SH.z0 + SH.z1) / 2, SW = SH.x1 - SH.x0, SD = SH.z0 - SH.z1;
  const roofY = (x) => SH.h0 + (x - SH.x0) / SW * (SH.h1 - SH.h0);
  plane(SW, SD, mFloorT, (SH.x0 + SH.x1) / 2, 0.006, SZC).rotation.x = -Math.PI / 2;
  for (const x of [SH.x0 + 0.08, 0, SH.x1 - 0.08]) for (const z of [SH.z0 - 0.08, SZC, SH.z1 + 0.08]) {
    if (x === 0 && z === SZC) continue;
    const h = roofY(x); box(0.16, h, 0.16, mSteel, x, h / 2, z);
  }
  {
    const len = Math.hypot(SW + 0.4, SH.h1 - SH.h0), ang = Math.atan2(SH.h1 - SH.h0, SW + 0.4);
    const r = plane(len, SD + 0.5, mCorrCeil, (SH.x0 + SH.x1) / 2, (SH.h0 + SH.h1) / 2 + 0.06, SZC, 0, { cast: true });
    r.rotation.order = 'ZXY'; r.rotation.x = -Math.PI / 2; r.rotation.z = ang;
    for (const z of [SZC - 2.2, SZC + 2.2]) { const k = plane(len - 0.8, 0.55, mSky, (SH.x0 + SH.x1) / 2, (SH.h0 + SH.h1) / 2 + 0.02, z); k.rotation.order = 'ZXY'; k.rotation.x = Math.PI / 2; k.rotation.z = ang; }
    for (const z of [SH.z0 - 0.08, SZC, SH.z1 + 0.08]) { const bm = box(len, 0.22, 0.08, mSteel, (SH.x0 + SH.x1) / 2, (SH.h0 + SH.h1) / 2 - 0.12, z, { cast: false }); bm.rotation.z = ang; }
    for (const x of [SH.x0 + 0.08, 0, SH.x1 - 0.08]) box(0.08, 0.18, SD, mSteel, x, roofY(x) - 0.1, SZC, { cast: false });
  }
  // fianco lungo chiuso in lamiera; sul fondo lamiera in basso e la gelosia di mattoni in alto
  plane(SD, roofY(SH.x1) - 0.1, mCorrWall, SH.x1 + 0.02, (roofY(SH.x1) - 0.1) / 2, SZC, -Math.PI / 2, { cast: true });
  {
    const latT = canvasTex(64, 32, (g) => {
      g.fillStyle = '#9c5a3c'; g.fillRect(0, 0, 64, 32);
      g.fillStyle = '#2a1a12'; for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) g.fillRect(4 + i * 16 + (j % 2) * 4, 4 + j * 16, 8, 8);
    }, [9, 2]);
    const mLat = std('lattice', { map: latT, roughness: 0.9 });
    plane(SW, 2.4, mCorrWall, (SH.x0 + SH.x1) / 2, 1.2, SH.z1 - 0.02, 0, { cast: true });
    plane(SW, 1.4, mLat, (SH.x0 + SH.x1) / 2, 3.1, SH.z1 - 0.02, 0, { cast: true });
  }
  // un telo azzurro appeso sul lato aperto, verso il fondo
  { const tp = plane(2.2, 2.0, std('tarp', { color: 0x6f93a8, roughness: 0.9, side: THREE.DoubleSide }), SH.x0 - 0.05, 3.0, SH.z1 + 1.4, Math.PI / 2); tp.rotation.z = 0.25; }
  // scaffali di ferro pieni di ceppi, contro il fianco chiuso (di fronte all'entrata)
  {
    const levels = [0.05, 0.82, 1.59, 2.36], xr = SH.x1 - 0.1, D2 = 0.85;
    for (const [za, zb] of [[SH.z0 - 0.4, SZC + 0.2], [SZC - 0.2, SH.z1 + 0.4]]) {
      for (const zz of [za, zb]) for (const xx of [xr, xr - D2]) box(0.05, 3.3, 0.05, mGalv, xx, 1.65, zz, { cast: false });
      for (const y of levels) {
        box(D2, 0.03, za - zb, mGalv, xr - D2 / 2, y, (za + zb) / 2, { cast: false });
        let zz = za - 0.2, i = 0;
        while (zz > zb + 0.2) {
          const r = 0.11 + 0.08 * Math.abs(Math.sin(i * 2.3 + y * 5)), L = 0.55 + 0.25 * Math.abs(Math.sin(i * 1.3 + y));
          const lg = add(new THREE.CylinderGeometry(r, r * 1.04, L, 14), mBark); lg.rotation.z = Math.PI / 2; lg.position.set(xr - 0.08 - L / 2, y + r + 0.015, zz - r);
          const cap = add(new THREE.CircleGeometry(r * 0.96, 14), mEnd, { cast: false }); cap.rotation.y = -Math.PI / 2; cap.position.set(xr - 0.08 - L - 0.002, y + r + 0.015, zz - r);
          zz -= 2 * r + 0.03; i++;
        }
      }
    }
    for (let i = 0; i < 16; i++) {
      const p = add(new THREE.CylinderGeometry(0.03, 0.03, 2.9, 8), mLight); p.position.set(xr - D2 - 0.3, 1.42, SH.z0 - 0.6 - i * 0.24); p.rotation.z = -0.28; p.rotation.x = (i % 3 - 1) * 0.05;
    }
    // due grossi tronchi a terra
    for (const [zz, r] of [[SH.z0 - 1.0, 0.36], [SH.z0 - 1.9, 0.3]]) { const t = add(new THREE.CylinderGeometry(r, r * 1.05, 1.6, 18), mBark); t.rotation.x = Math.PI / 2; t.rotation.z = 0.3; t.position.set(1.6, r, zz); }
  }
  // la parete degli attrezzi sul fondo: sgorbie, mazzuoli, il compasso, la maschera, la mola gialla
  {
    const xc = -0.8, zw = SH.z1 + 0.06;
    plane(2.4, 1.5, mPly, xc, 1.75, zw, 0);
    box(2.1, 0.03, 0.25, mWood, xc, 1.42, zw + 0.13, { cast: false });
    for (let i = 0; i < 9; i++) {
      const xx = xc - 0.9 + i * 0.22;
      const hd = add(new THREE.CylinderGeometry(0.025, 0.03, 0.16, 10), mLight, { cast: false }); hd.position.set(xx, 1.55, zw + 0.12);
      const bl = add(new THREE.CylinderGeometry(0.008, 0.012, 0.18, 6), mSteel, { cast: false }); bl.position.set(xx, 1.38, zw + 0.12);
    }
    for (let i = 0; i < 4; i++) { const m = add(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 14), mLight, { cast: false }); m.rotation.x = Math.PI / 2; m.position.set(xc - 0.6 + i * 0.32, 2.15, zw + 0.12); }
    const cp = add(new THREE.CylinderGeometry(0.008, 0.008, 0.5, 6), mSteel, { cast: false }); cp.position.set(xc + 0.75, 2.1, zw + 0.06); cp.rotation.z = 0.35;
    const cp2 = add(new THREE.CylinderGeometry(0.008, 0.008, 0.5, 6), mSteel, { cast: false }); cp2.position.set(xc + 0.9, 2.1, zw + 0.06); cp2.rotation.z = -0.35;
    box(0.24, 0.16, 0.12, mWhite, xc + 0.35, 2.35, zw + 0.1, { cast: false });
    box(0.9, 0.06, 0.5, mWood, xc + 0.2, 0.75, zw + 0.25);
    box(0.45, 0.26, 0.3, mYellow, xc + 0.2, 0.91, zw + 0.25);
    for (const dx of [-0.3, 0.3]) { const wd = add(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 20), mGrey); wd.rotation.z = Math.PI / 2; wd.position.set(xc + 0.2 + dx, 0.95, zw + 0.25); }
  }
  // il ceppo con la testa scolpita, la "I" arrugginita, i trucioli
  const STUMP = { x: 1.0, z: SZC - 0.2 };
  {
    const st = add(new THREE.CylinderGeometry(0.46, 0.52, 0.66, 28), mBark); st.position.set(STUMP.x, 0.33, STUMP.z);
    const top = add(new THREE.CircleGeometry(0.455, 28), mEnd, { cast: false }); top.rotation.x = -Math.PI / 2; top.position.set(STUMP.x, 0.661, STUMP.z);
    // la testa scolpita: un uovo di legno con il naso, le arcate, le orbite, la bocca e il mento; le faccette
    // fini dello scalpello (flat shading). Guarda verso chi entra dal lato aperto.
    const hg = new THREE.IcosahedronGeometry(1, 5);
    const p = hg.attributes.position, v = new THREE.Vector3();
    const gs = (a, s) => Math.exp(-(a / s) * (a / s));
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const x = v.x, y = v.y, z = v.z, front = Math.max(0, z);
      let d = 0.035 * Math.sin(x * 9.0 + y * 4.0) * Math.sin(z * 7.0 - y * 6.0);              // colpi di sgorbia
      d += 0.2 * gs(x, 0.12) * gs(y + 0.02, 0.26) * front * front;                              // naso
      d += 0.07 * gs(y - 0.24, 0.07) * gs(Math.abs(x) - 0.28, 0.3) * front;                    // arcate
      d -= 0.1 * gs(Math.abs(x) - 0.31, 0.13) * gs(y - 0.1, 0.09) * front;                     // orbite
      d -= 0.05 * gs(y + 0.36, 0.035) * gs(x, 0.22) * front;                                   // bocca
      d += 0.06 * gs(y + 0.56, 0.12) * gs(x, 0.25) * front;                                    // mento
      d += 0.05 * gs(Math.abs(x) - 0.95, 0.12) * gs(y - 0.05, 0.2);                            // orecchie
      v.multiplyScalar(1 + d);
      if (v.z < -0.62) v.z = -0.62 + (v.z + 0.62) * 0.35;                                       // nuca piatta
      if (v.y < -0.78) v.y = -0.78;                                                            // taglio del collo
      p.setXYZ(i, v.x * 0.29, v.y * 0.43, v.z * 0.32);
    }
    hg.computeVertexNormals();
    const mHead = chukum('#c69567', 'carvedHead', { tri: 2.4, normal: 0.6, mottle: 0.35, rough: 0.7, gobo: false }); mHead.flatShading = true;
    const head = add(hg, mHead); head.position.set(STUMP.x, 1.0, STUMP.z); head.rotation.y = -1.13;
    const chips = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.006, 0.025), mLight, 180);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    let sd = 11; const R = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 180; i++) {
      const a = R() * Math.PI * 2, r = i < 40 ? R() * 0.4 : 0.55 + Math.sqrt(R()) * 1.6, y = i < 40 ? 0.665 : 0.006;
      e.set(R() * 0.6, R() * 3, R() * 0.6);
      m4.compose(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), q.setFromEuler(e), new THREE.Vector3(1, 1, 1).multiplyScalar(0.6 + R()));
      chips.setMatrixAt(i, m4);
    }
    chips.position.set(STUMP.x, 0, STUMP.z); chips.receiveShadow = true; group.add(chips);
    const ix = STUMP.x - 0.35, iz = STUMP.z - 1.15;   // di lato: non copre la testa
    box(0.12, 1.4, 0.12, mRust, ix, 0.78, iz);
    box(0.16, 0.09, 0.62, mRust, ix, 1.47, iz);
    box(0.14, 0.07, 0.7, mRust, ix, 0.08, iz);
    box(0.62, 0.07, 0.14, mRust, ix, 0.08, iz);
  }
  // il piano tondo di legno sul cavalletto, le tavole accatastate, il telaio di tavole a terra
  { const d = add(new THREE.CylinderGeometry(0.78, 0.78, 0.07, 48), mLight); d.position.set(-1.9, 0.78, SH.z1 + 1.6);
    box(0.9, 0.74, 0.08, mWood, -1.9, 0.37, SH.z1 + 1.15); box(0.9, 0.74, 0.08, mWood, -1.9, 0.37, SH.z1 + 2.05); }
  for (let i = 0; i < 9; i++) box(2.3, 0.045, 0.26, mWood, 0.4, 0.03 + i * 0.05, SH.z0 - 0.55 + (i % 2) * 0.02);
  for (const [w, d, x, z] of [[2.2, 0.06, -1.5, SH.z0 - 1.6], [2.2, 0.06, -1.5, SH.z0 - 3.2], [0.06, 1.6, -2.6, SH.z0 - 2.4], [0.06, 1.6, -0.4, SH.z0 - 2.4]]) box(w, 0.28, d, mPly, x, 0.14, z);
  const lt = new THREE.PointLight(0xfff1dc, 9, 12, 1.5); lt.position.set(0.4, 3.4, SZC); group.add(lt);

  // ---------------------------------------------------------------- piano di sopra: l'ufficio sotto il tetto a falde
  const YF = Y1, PZ = -8.6;   // pavimento; la vetrata che divide la sala davanti dalla stanza lunga
  plane(X1 - X0, ZF - ZB, mTiles2, 0, YF + 0.004, (ZF + ZB) / 2).rotation.x = -Math.PI / 2;
  // soffitto a falde (due piani dal filo della gronda al colmo)
  {
    const g = new THREE.BufferGeometry();
    const P = [X0, YE, ZF, 0, YR - 0.02, ZF, 0, YR - 0.02, ZB, X0, YE, ZB, 0, YR - 0.02, ZF, X1, YE, ZF, X1, YE, ZB, 0, YR - 0.02, ZB];
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
    g.computeVertexNormals();
    mCeil.side = THREE.DoubleSide;
    anchor(add(g, mCeil, { cast: false }));
    box(0.12, 0.12, ZF - ZB, mPlaster, 0, YR - 0.07, (ZF + ZB) / 2, { cast: false });   // il colmo
  }
  // intonaco sulle pareti: le testate a capanna (con l'oblò sul fondo, il bovindo e la finestrella davanti) e i fianchi
  {
    const gable = (holes) => { const sh = new THREE.Shape(); sh.moveTo(X0, YF); sh.lineTo(X1, YF); sh.lineTo(X1, YE); sh.lineTo(0, YR - 0.02); sh.lineTo(X0, YE); sh.lineTo(X0, YF); holes.forEach((h) => sh.holes.push(h)); return sh; };
    const o = new THREE.Path(); o.absarc(0, OC.y, OC.r, 0, Math.PI * 2, true);
    add(new THREE.ShapeGeometry(gable([o]), 40), mPlaster, { cast: false }).position.set(0, 0, ZB + 0.004);
    const back = new THREE.ShapeGeometry(gable([rectPath(new THREE.Path(), WS.x0, WS.y0, WS.x1, WS.y1)]));
    const fr = add(back, mPlaster, { cast: false }); fr.position.set(0, 0, ZF - 0.004); fr.rotation.y = Math.PI; fr.scale.x = -1;
    // fianco della scala (con finestre e porta) e fianco del tavolo (pieno dopo il bovindo)
    // (forma disegnata in (-z, y) e girata di +90°: guarda verso l'interno, +x)
    const sh = new THREE.Shape(); sh.moveTo(-ZF, YF); sh.lineTo(-ZB, YF); sh.lineTo(-ZB, YE); sh.lineTo(-ZF, YE); sh.lineTo(-ZF, YF);
    for (const k of ['small', 'big', 'grille', 'door']) { const [a0, b0, a1, b1] = SIDE[k]; sh.holes.push(rectPath(new THREE.Path(), -a1, b0, -a0, b1)); }
    anchor(add(new THREE.ShapeGeometry(sh).rotateY(Math.PI / 2), mPlaster, { cast: false })).position.x = X0 + 0.004;
    plane(WC.z1 - ZB, YE - YF, mPlaster, X1 - 0.004, (YF + YE) / 2, (WC.z1 + ZB) / 2, -Math.PI / 2);
  }
  // la vetrata a capanna con i telai bianchi
  {
    const xs = [X0, -2.4, -1.2, 0, 1.2, 2.4, X1];
    for (const x of xs) { const h = ceilY(x) - YF; box(0.06, h, 0.07, mWhiteF, x, YF + h / 2, PZ, { cast: false }); }
    box(X1 - X0, 0.06, 0.07, mWhiteF, 0, 6.3, PZ, { cast: false });
    box(X1 - X0, 0.06, 0.07, mWhiteF, 0, YF + 0.03, PZ, { cast: false });
    const gl = new THREE.Shape(); gl.moveTo(X0, YF); gl.lineTo(X1, YF); gl.lineTo(X1, YE); gl.lineTo(0, YR - 0.03); gl.lineTo(X0, YE); gl.lineTo(X0, YF);
    const gm = add(new THREE.ShapeGeometry(gl), mGlass, { cast: false }); gm.position.set(0, 0, PZ - 0.01); gm.renderOrder = 3;
    // due falde vetrate seguono il soffitto (telai inclinati)
    for (const sgn of [-1, 1]) { const len = Math.hypot(X1, YR - YE); const r = box(len, 0.06, 0.07, mWhiteF, sgn * X1 / 2, (YE + YR) / 2 - 0.03, PZ, { cast: false }); r.rotation.z = -sgn * Math.atan2(YR - YE, X1); }
  }
  // sala davanti: tavolo tondo di legno, sedie nere, la grande lampada di carta, la credenza scura, il quadro con la sedia,
  // la scrivania di vetro accanto al bovindo, il climatizzatore e il totem di perle di legno appeso
  {
    const tx = -0.9, tz = -6.7;
    const tp = add(new THREE.CylinderGeometry(0.76, 0.76, 0.05, 48), mWood); tp.position.set(tx, YF + 0.75, tz);
    const ft = add(new THREE.CylinderGeometry(0.09, 0.12, 0.72, 16), mWood); ft.position.set(tx, YF + 0.37, tz);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + 0.4, cx = tx + Math.cos(a) * 0.98, cz = tz + Math.sin(a) * 0.98;
      box(0.42, 0.04, 0.42, mBlack, cx, YF + 0.45, cz).rotation.y = -a;
      const bk = box(0.42, 0.4, 0.04, mBlack, cx + Math.cos(a) * 0.2, YF + 0.67, cz + Math.sin(a) * 0.2); bk.rotation.y = -a + Math.PI / 2;
      for (const sg of [-1, 1]) box(0.025, 0.45, 0.025, mAlu, cx + sg * 0.16 * Math.sin(a), YF + 0.22, cz - sg * 0.16 * Math.cos(a));
    }
    const ln = add(new THREE.SphereGeometry(0.5, 32, 20), mLantern, { cast: false }); ln.position.set(tx, YF + 3.25, tz);
    box(0.01, ceilY(tx) - (YF + 3.75), 0.01, mSteel, tx, (YF + 3.75 + ceilY(tx)) / 2, tz, { cast: false });
    box(2.2, 0.78, 0.45, mDarkWood, -2.3, YF + 0.39, ZF - 0.25);
    plane(0.6, 0.75, mArt, -2.6, YF + 1.75, ZF - 0.006, Math.PI);
    box(0.68, 0.83, 0.03, mFrame, -2.6, YF + 1.75, ZF - 0.02, { cast: false });
    for (let i = 0; i < 6; i++) box(0.04, 0.28, 0.2, i % 2 ? mWhite : mDarkWood, -1.6 + i * 0.07, YF + 0.92, ZF - 0.25, { cast: false });
    plane(1.6, 0.85, mDeskGlass, 2.45, YF + 0.76, -5.85).rotation.x = -Math.PI / 2;
    for (const dx of [-0.75, 0.75]) for (const dz of [-0.38, 0.38]) box(0.045, 0.76, 0.045, mAlu, 2.45 + dx, YF + 0.38, -5.85 + dz);
    box(0.5, 0.07, 0.48, mWhite, 2.45, YF + 0.5, -6.75); box(0.5, 0.55, 0.06, mWhite, 2.45, YF + 0.85, -6.98);
    box(0.9, 0.3, 0.22, mWhite, X1 - 0.12, YE - 0.45, -7.7, { cast: false }).rotation.y = Math.PI / 2;
    for (let i = 0; i < 14; i++) { const b = add(new THREE.SphereGeometry(0.055, 10, 8), mDarkWood, { cast: false }); b.position.set(-3.1, YF + 1.2 + i * 0.13, -7.9); }
  }
  // stanza lunga: il lungo tavolo chiaro sul fianco, le sedie bianche, i monitor; lo sgabello di listelli
  {
    const tx = X1 - 0.47, z0 = -9.3, z1 = -14.3, zc = (z0 + z1) / 2;
    add(new RoundedBoxGeometry(0.92, 0.07, z0 - z1, 2, 0.01), mTerrazzo).position.set(tx, YF + 0.76, zc);
    for (const zz of [z0 - 0.2, zc, z1 + 0.2]) box(0.7, 0.72, 0.06, mSteel, tx, YF + 0.36, zz);
    for (const zz of [-10.3, -12.7]) {
      box(0.04, 0.36, 0.6, mBlack, tx + 0.22, YF + 1.05, zz);
      box(0.15, 0.2, 0.04, mBlack, tx + 0.25, YF + 0.88, zz);
      box(0.18, 0.015, 0.45, mWhite, tx - 0.15, YF + 0.805, zz, { cast: false });
    }
    for (const zz of [-9.9, -11.1, -12.3, -13.5]) {
      const cx = tx - 0.78;
      box(0.5, 0.07, 0.48, mWhite, cx, YF + 0.5, zz); box(0.06, 0.55, 0.48, mWhite, cx - 0.24, YF + 0.86, zz);
      box(0.06, 0.45, 0.06, mAlu, cx, YF + 0.25, zz);
      for (let i = 0; i < 5; i++) { const a = i * 1.2566; box(0.32, 0.03, 0.04, mAlu, cx + Math.cos(a) * 0.16, YF + 0.04, zz + Math.sin(a) * 0.16).rotation.y = -a; }
    }
    for (let i = 0; i < 5; i++) box(0.4, 0.03, 0.06, mWood, 1.6, YF + 0.45, -9.15 - i * 0.08);
    for (const sx of [-0.17, 0.17]) { const lg = box(0.04, 0.5, 0.04, mWood, 1.6 + sx, YF + 0.22, -9.3); lg.rotation.x = sx * 1.2; }
    // lampade a sospensione sopra il tavolo
    for (const zz of [-10.6, -13.0]) {
      const lx = tx - 0.1, cy = ceilY(lx);
      box(0.01, cy - (YF + 2.75), 0.01, mSteel, lx, (YF + 2.75 + cy) / 2, zz, { cast: false });
      const sh = add(new THREE.ConeGeometry(0.2, 0.18, 24, 1, true), mShade, { cast: false }); sh.position.set(lx, YF + 2.66, zz);
    }
  }
  // finestre con le piante: l'albero sottile e il filodendro in vasi di terracotta
  {
    const px = X0 + 0.45, pz = -8.95;
    const pot = add(new THREE.CylinderGeometry(0.26, 0.2, 0.48, 20), mPot); pot.position.set(px, YF + 0.24, pz);
    const tr = add(new THREE.CylinderGeometry(0.014, 0.022, 2.7, 6), mWood); tr.position.set(px + 0.05, YF + 1.75, pz); tr.rotation.z = -0.05;
    for (let i = 0; i < 30; i++) {
      const y = YF + 1.5 + (i / 30) * 1.6, a = i * 2.4;
      const lf = add(new THREE.PlaneGeometry(0.36, 0.12), mLeaf, { cast: false });
      lf.position.set(px + Math.cos(a) * 0.24, y, pz + Math.sin(a) * 0.24); lf.rotation.set(0.3, -a, 0.4);
    }
    const p2 = add(new THREE.CylinderGeometry(0.3, 0.24, 0.42, 20), mPot); p2.position.set(X0 + 0.4, YF + 0.21, -11.6);
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7, lf = add(new THREE.CircleGeometry(0.22, 10), mLeaf, { cast: false });
      lf.scale.set(0.7, 1.2, 1); lf.position.set(X0 + 0.4 + Math.cos(a) * 0.22, YF + 0.7 + (i % 3) * 0.18, -11.6 + Math.sin(a) * 0.22); lf.rotation.set(-0.6, a, 0);
    }
    plane(0.62, 0.62, mBlinds, X0 + 0.1, 4.95, (SIDE.grille[0] + SIDE.grille[2]) / 2, Math.PI / 2).scale.x = 0.95;
  }
  // il ventilatore al colmo
  {
    const fz = -11.6;
    box(0.03, 0.45, 0.03, mSteel, 0, YR - 0.32, fz, { cast: false });
    const hub = add(new THREE.CylinderGeometry(0.09, 0.09, 0.1, 16), mSteel, { cast: false }); hub.position.set(0, YR - 0.58, fz);
    for (let i = 0; i < 3; i++) { const bl = box(0.6, 0.012, 0.12, mDarkWood, 0, YR - 0.6, fz, { cast: false }); bl.rotation.y = i * 2.094; bl.translateX(0.36); }
  }
  // l'oblò tondo nella capanna di fondo
  {
    const g = add(new THREE.CircleGeometry(OC.r, 40), mOcul, { cast: false }); g.position.set(0, OC.y, zB + 0.1);
    const ring = add(new THREE.TorusGeometry(OC.r + 0.02, 0.04, 10, 48), mWhiteF, { cast: false }); ring.position.set(0, OC.y, ZB + 0.03);
  }
  // gli scaffali zincati con i ripiani di legno: plastici nelle teche, cassette in basso, la stampante 3D accanto;
  // sui tre ripiani centrali, un progetto per vano (si toccano)
  const works = [];
  {
    const BW = 0.95, D = 0.42, z = ZB + 0.01 + D / 2, levels = [YF + 0.04, 4.45, 5.33, 6.21];
    const bays = [-2, -1, 0, 1, 2].map((k) => k * BW);   // centri dei vani: due di lato, tre al centro
    const xs = [bays[0] - BW / 2, ...bays.map((c) => c + BW / 2)];
    xs.forEach((x, i) => { const tall = i >= 1 && i <= 4 ? 7.05 : 6.6; const h = tall - YF; for (const dz of [-D / 2, D / 2]) box(0.035, h, 0.035, mGalv, x, YF + h / 2, z + dz, { cast: false }); });
    const x0 = xs[0], x1 = xs[xs.length - 1];
    const board = (xa, xb, y) => {
      box(xb - xa, 0.03, D, mShelfWood, (xa + xb) / 2, y, z, { cast: false });
      for (const dz of [-D / 2, D / 2]) box(xb - xa, 0.04, 0.02, mGalv, (xa + xb) / 2, y + 0.02, z + dz, { cast: false });
    };
    for (const y of levels) board(x0, x1, y);
    board(x0, xs[1], 6.6); board(xs[4], x1, 6.6);   // il ripiano alto solo sui vani laterali (più bassi)
    box(BW * 3, 0.03, D, mShelfWood, 0, 7.05, z, { cast: false });
    // cassette verdi (e una arancio) sul ripiano più basso
    bays.forEach((c, i) => box(BW - 0.12, 0.34, D - 0.06, i === 2 ? mOrange : mGreen, c, YF + 0.04 + 0.19, z));
    // plastici bianchi nelle teche di plexiglas sui vani laterali
    const model = (cx, y, w, h, d) => {
      box(w, h, d, mWhite, cx, y + 0.06 + h / 2, z);
      box(w + 0.12, 0.04, d + 0.1, mDarkWood, cx, y + 0.04, z);
      box(w + 0.1, h + 0.12, d + 0.08, mAcrylic, cx, y + 0.06 + (h + 0.12) / 2, z, { cast: false });
    };
    for (const c of [bays[0], bays[4]]) { model(c, 4.45, 0.6, 0.28, 0.3); model(c, 5.33, 0.5, 0.22, 0.28); model(c, 6.21, 0.45, 0.2, 0.26); }
    // la stampante 3D
    box(0.5, 0.72, 0.5, mBlack, X0 + 0.55, YF + 0.36, ZB + 0.35);
    box(0.42, 0.42, 0.04, mSteel, X0 + 0.55, YF + 0.95, ZB + 0.15);
    const spool = add(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 20), mBlack, { cast: false }); spool.rotation.x = Math.PI / 2; spool.position.set(X0 + 0.55, YF + 1.25, ZB + 0.15);
    box(0.32, 0.03, 0.3, mSteel, X0 + 0.55, YF + 0.78, ZB + 0.35);
    // il bidone dell'acqua
    const wb = add(new THREE.CylinderGeometry(0.15, 0.15, 0.5, 20), mWater); wb.position.set(X1 - 0.5, YF + 0.25, ZB + 0.45);
    // i progetti: 3 × 3 sui vani centrali (si leggono da sinistra a destra dopo lo specchio)
    const fw = 0.62, fh = 0.76;
    OBRAS.slice(0, 9).forEach((o, i) => {
      const c = i % 3, r = Math.floor(i / 3);
      const x = (1 - c) * BW, y = levels[3 - r] + 0.03 + fh / 2 + 0.03;
      const fr = box(fw + 0.06, fh + 0.06, 0.03, mFrame, x, y, z + 0.02, { cast: false }); fr.rotation.x = -0.07;
      const ph = plane(fw, fh, photoMat(o.photos[0], fw / fh), x, y, z + 0.04, 0); ph.rotation.x = -0.07;
      ph.userData.obra = i;
      works.push(ph);
    });
  }
  const lo = new THREE.PointLight(0xffe0bc, 10, 12, 1.5); lo.position.set(0.6, 6.9, -11.6); group.add(lo);

  // come nella realtà (video e foto): la scala esterna sta sul fianco destro e sale verso il fondo, il bovindo in alto a
  // sinistra su strada. Il disegno qui sopra è speculare: lo si specchia in x.
  for (const o of group.children.slice(first)) {
    o.position.x *= -1; o.rotation.y *= -1; o.rotation.z *= -1;
    if (o.geometry && (o.geometry.type === 'ExtrudeGeometry' || o.geometry.type === 'ShapeGeometry' || o.geometry.type === 'BufferGeometry')) o.scale.x *= -1;
  }
  return { works, objects: group.children.slice(first) };
}
