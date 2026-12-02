// L'edificio di Enekén sul bastione della storia, ricostruito dal video della visita allo studio:
// due piani in cemento a vista gettato in casseri di tavole verticali (grigio caldo), la scala esterna in
// cemento con il parapetto a gradoni e la grata metallica sotto, le lampade tonde nere, la finestra d'angolo con
// le veneziane bianche, la finestrella con il telaio blu e la grata.
// Piano terra: il taller (tetto di lamiera con lucernari e travi d'acciaio, scaffali pieni di ceppi, pali
// appoggiati, la parete degli attrezzi con la mola gialla, il grande ceppo con la testa scolpita, la scultura a "I"
// di ferro arrugginito, il piano tondo di legno, segatura ovunque).
// Piano di sopra: l'ufficio (intonaco tortora, cementine a quadri, scrivania di vetro su telaio d'alluminio davanti
// alla finestra d'angolo, sedia bianca, disegni appesi, tavolo tondo di legno sotto la lampada di carta, l'albero
// sottile in vaso, scaffali metallici con i plastici e le cassette verdi, la parete con i lavori).
// Coordinate del disegno dello studio (courtyard.js → studioPoint): facciata su z = -4.65, fondo su z = -15.4,
// x da -4 a 4. Ogni oggetto ha z < -3.36: così passa nel gruppo dello studio.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { patch } from './core.js';
import { OBRAS } from './obras.js';

export const BLD = { zF: -4.65, zB: -15.4, x: 4, t: 0.3, y1: 3.6, yC: 7.3, yP: 7.95 };
export const TALLER_DOOR = { x0: -1.4, x1: 3.0, h: 3.0 };
export const EXT_STAIR = { x: -4.6, w: 1.2, z0: -4.75, z1: -10.15, n: 18 };   // fuori, lungo il muro sinistro
export const UP_DOOR = { z0: -11.4, z1: -10.5, y1: 5.8 };
export const WORKS = { x: 3.68, zc: -11.2, yc: 5.45, w: 0.72, h: 0.88, g: 0.15 };   // parete dei lavori (ufficio)

const canvasTex = (w, h, draw, repeat) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
};

export function buildOffice({ add, group, chukum }) {
  const first = group.children.length;   // per lo specchio finale
  const { zF, zB, x: XW, t: T, y1: Y1, yC: YC, yP: YP } = BLD;
  const X0 = -XW + T, X1 = XW - T, ZF = zF - T, ZB = zB + T;   // facce interne
  const box = (w, h, d, m, x, y, z, o) => { const b = add(new THREE.BoxGeometry(w, h, d), m, o); b.position.set(x, y, z); return b; };
  const plane = (w, h, m, x, y, z, ry = 0, o = { cast: false }) => { const p = add(new THREE.PlaneGeometry(w, h), m, o); p.position.set(x, y, z); p.rotation.y = ry; return p; };
  const std = (key, o, extra = {}) => patch(new THREE.MeshStandardMaterial(o), { key, reveal: true, ...extra });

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

  // ---------------------------------------------------------------- l'edificio: muri, solai, tetto
  // facciata (verso la scala d'arrivo): al piano terra il portone del taller, la porta col vetro smerigliato e
  // il vetrocemento; sopra la finestra d'angolo e la finestrella blu
  const D = TALLER_DOOR;
  box(D.x0 + XW, Y1, T, mConc, (-XW + D.x0) / 2, Y1 / 2, zF - T / 2);
  box(XW - D.x1, Y1, T, mConc, (D.x1 + XW) / 2, Y1 / 2, zF - T / 2);
  box(D.x1 - D.x0, Y1 - D.h, T, mConc, (D.x0 + D.x1) / 2, (D.h + Y1) / 2, zF - T / 2);
  const WC = { x0: 0.6, y0: 4.4, y1: 6.4, z1: -6.6 };   // finestra d'angolo (fronte e fianco destro)
  const WS = { x0: -3.0, x1: -2.0, y0: 5.2, y1: 6.2 };   // finestrella blu
  {
    const sh = new THREE.Shape();
    sh.moveTo(-XW, Y1); sh.lineTo(WC.x0, Y1); sh.lineTo(WC.x0, YP); sh.lineTo(-XW, YP); sh.lineTo(-XW, Y1);
    const h = new THREE.Path(); h.moveTo(WS.x0, WS.y0); h.lineTo(WS.x1, WS.y0); h.lineTo(WS.x1, WS.y1); h.lineTo(WS.x0, WS.y1); h.lineTo(WS.x0, WS.y0);
    sh.holes.push(h);
    const g = add(new THREE.ExtrudeGeometry(sh, { depth: T, bevelEnabled: false }), mConc);
    g.position.set(0, 0, zF - T);
  }
  box(XW - WC.x0, WC.y0 - Y1, T, mConc, (WC.x0 + XW) / 2, (Y1 + WC.y0) / 2, zF - T / 2);
  box(XW - WC.x0, YP - WC.y1, T, mConc, (WC.x0 + XW) / 2, (WC.y1 + YP) / 2, zF - T / 2);
  // fianco destro: pieno al piano terra; sopra, la finestra d'angolo poi pieno
  box(T, Y1, zF - zB, mConc, XW - T / 2, Y1 / 2, (zF + zB) / 2);
  box(T, YP - Y1, WC.z1 - zB, mConc, XW - T / 2, (Y1 + YP) / 2, (WC.z1 + zB) / 2);
  box(T, WC.y0 - Y1, zF - WC.z1, mConc, XW - T / 2, (Y1 + WC.y0) / 2, (zF + WC.z1) / 2);
  box(T, YP - WC.y1, zF - WC.z1, mConc, XW - T / 2, (WC.y1 + YP) / 2, (zF + WC.z1) / 2);
  // fianco sinistro: la porta dell'ufficio in cima alla scala esterna
  const U = UP_DOOR;
  box(T, Y1, zF - zB, mConc, -XW + T / 2, Y1 / 2, (zF + zB) / 2);
  box(T, YP - Y1, zF - U.z1, mConc, -XW + T / 2, (Y1 + YP) / 2, (zF + U.z1) / 2);
  box(T, YP - Y1, U.z0 - zB, mConc, -XW + T / 2, (Y1 + YP) / 2, (U.z0 + zB) / 2);
  box(T, YP - U.y1, U.z1 - U.z0, mConc, -XW + T / 2, (U.y1 + YP) / 2, (U.z0 + U.z1) / 2);
  // fondo, solaio intermedio, tetto con parapetto
  box(2 * XW, YP, T, mConc, 0, YP / 2, zB + T / 2);
  box(X1 - X0, 0.25, ZF - ZB, mConc, 0, Y1 - 0.125, (ZF + ZB) / 2);
  box(2 * XW, 0.25, zF - zB, mConc, 0, YC + 0.125, (zF + zB) / 2);
  // cornice del cassero tra i due piani (si legge in facciata)
  box(2 * XW + 0.02, 0.06, 0.04, mConc, 0, Y1, zF + 0.01, { cast: false });

  // ---------------------------------------------------------------- facciata: dettagli del video
  // portone del taller: telaio d'acciaio e cassonetto della serranda alzata
  box(D.x1 - D.x0 + 0.16, 0.22, 0.34, mGrey, (D.x0 + D.x1) / 2, D.h + 0.11, zF + 0.05);
  for (const x of [D.x0 - 0.04, D.x1 + 0.04]) box(0.08, D.h, 0.1, mSteel, x, D.h / 2, zF + 0.02);
  // porta con il vetro smerigliato e la colonna di vetrocemento
  box(0.92, 2.25, 0.06, mSteel, -3.0, 1.125, zF + 0.02);
  plane(0.62, 0.9, mFrost, -3.0, 1.6, zF + 0.055);
  plane(0.62, 0.8, mGrey, -3.0, 0.55, zF + 0.055);
  plane(0.5, 2.0, mGlassBlock, -2.15, 1.1, zF + 0.01);
  // lampade tonde nere
  const lampDisc = (x, y, z, ry) => { const l = add(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 28), mSteel, { cast: false }); l.rotation.x = Math.PI / 2; l.rotation.y = ry; l.position.set(x, y, z); };
  lampDisc(-3.0, 2.65, zF + 0.03, 0);
  lampDisc(-XW - 0.03, 3.0, -6.4, Math.PI / 2);
  lampDisc(-XW - 0.03, 6.25, -10.95, Math.PI / 2);
  // finestra d'angolo: vetro, veneziane bianche mezze abbassate, telaio scuro e la cornice sporgente
  plane(XW - WC.x0, WC.y1 - WC.y0, mBlinds, (WC.x0 + XW) / 2, WC.y0 + (WC.y1 - WC.y0) * 0.62, zF - T / 2, 0).scale.y = 0.75;
  plane(zF - WC.z1, WC.y1 - WC.y0, mBlinds, XW - T / 2, WC.y0 + (WC.y1 - WC.y0) * 0.62, (zF + WC.z1) / 2, Math.PI / 2).scale.y = 0.75;
  plane(XW - WC.x0, WC.y1 - WC.y0, mGlass, (WC.x0 + XW) / 2, (WC.y0 + WC.y1) / 2, zF - 0.05).renderOrder = 3;
  plane(zF - WC.z1, WC.y1 - WC.y0, mGlass, XW - 0.05, (WC.y0 + WC.y1) / 2, (zF + WC.z1) / 2, Math.PI / 2).renderOrder = 3;
  for (const y of [WC.y0, WC.y1]) {
    box(XW - WC.x0 + 0.35, 0.12, 0.35, mConc, (WC.x0 + XW + 0.35) / 2, y + (y === WC.y0 ? -0.06 : 0.06), zF + 0.17);
    box(0.35, 0.12, zF - WC.z1, mConc, XW + 0.17, y + (y === WC.y0 ? -0.06 : 0.06), (zF + WC.z1) / 2);
  }
  for (const x of [WC.x0 + 0.03, (WC.x0 + XW) / 2]) box(0.05, WC.y1 - WC.y0, 0.06, mSteel, x, (WC.y0 + WC.y1) / 2, zF - 0.03, { cast: false });
  box(0.06, WC.y1 - WC.y0, 0.06, mSteel, XW - 0.03, (WC.y0 + WC.y1) / 2, zF - 0.03, { cast: false });
  // finestrella con telaio blu e grata
  for (const [w, h, x, y] of [[1.0, 0.06, -2.5, WS.y0], [1.0, 0.06, -2.5, WS.y1], [0.06, 1.0, WS.x0, 5.7], [0.06, 1.0, WS.x1, 5.7]]) box(w, h, 0.08, mBlue, x, y, zF - 0.02, { cast: false });
  for (let i = 1; i < 5; i++) box(0.025, 1.0, 0.03, mBlue, WS.x0 + i * 0.2, 5.7, zF + 0.03, { cast: false });
  for (let i = 1; i < 4; i++) box(1.0, 0.025, 0.03, mBlue, -2.5, WS.y0 + i * 0.25, zF + 0.03, { cast: false });
  plane(1.0, 1.0, mGlass, -2.5, 5.7, zF - 0.12).renderOrder = 3;

  // ---------------------------------------------------------------- la scala esterna in cemento (fianco sinistro)
  {
    const { x, w, z0, z1, n } = EXT_STAIR, run = (z0 - z1) / n, rise = Y1 / n;
    const xo = x - w / 2;   // bordo esterno (verso il vuoto)
    for (let k = 0; k < n; k++) {
      const top = (k + 1) * rise, zc = z0 - (k + 0.5) * run;
      box(w, 0.38, run + 0.002, mConc, x, top - 0.19, zc);                       // gradino e soletta
      box(0.16, 1.33, run + 0.002, mConc, xo - 0.08, top - 0.38 + 0.665, zc);      // parapetto a gradoni
    }
    // pianerottolo davanti alla porta, col parapetto che gira
    const LZ1 = z1, LZ0 = U.z0 - 0.2;
    box(w, 0.38, LZ1 - LZ0, mConc, x, Y1 - 0.19, (LZ0 + LZ1) / 2);
    box(0.16, 1.33, LZ1 - LZ0, mConc, xo - 0.08, Y1 - 0.38 + 0.665, (LZ0 + LZ1) / 2);
    box(w + 0.16, 1.33, 0.16, mConc, x - 0.08, Y1 - 0.38 + 0.665, LZ0 - 0.08);
    box(0.3, Y1 - 0.38, 0.3, mConc, xo + 0.15, (Y1 - 0.38) / 2, LZ0 + 0.15);   // pilastrino sotto il pianerottolo
    // sotto la scala: la grata di lamiera grigia a listelli verticali
    const M = 58;
    for (let i = 0; i < M; i++) {
      const zz = z0 - 0.05 - (i + 0.5) * ((z0 - LZ0 - 0.1) / M);
      const under = Math.max(0.05, Math.min(Y1 - 0.38, ((z0 - zz) / (z0 - z1)) * Y1 - 0.38));
      box(0.03, under, 0.055, mGrey, xo + 0.05, under / 2, zz, { cast: false });
    }
    // porta dell'ufficio: telaio blu con la grata, anta aperta verso l'interno
    for (const zz of [U.z0, U.z1]) box(0.12, U.y1 - Y1, 0.06, mBlue, -XW - 0.02, (Y1 + U.y1) / 2, zz);
    box(0.12, 0.06, U.z1 - U.z0, mBlue, -XW - 0.02, U.y1, (U.z0 + U.z1) / 2);
    // anta aperta a 90° contro lo spigolo interno: non ingombra il passaggio
    box(U.z1 - U.z0 - 0.04, U.y1 - Y1 - 0.05, 0.04, mBlue, X0 + (U.z1 - U.z0) / 2, (Y1 + U.y1) / 2, U.z0 - 0.03, { cast: false });
  }

  // ---------------------------------------------------------------- piano terra: il taller
  plane(X1 - X0, ZF - ZB, mFloorT, 0, 0.004, (ZF + ZB) / 2).rotation.x = -Math.PI / 2;
  {
    const c = plane(ZF - ZB, X1 - X0, mCorrCeil, 0, Y1 - 0.26, (ZF + ZB) / 2); c.rotation.x = Math.PI / 2; c.rotation.z = Math.PI / 2;
    for (const x of [-1.3, 1.6]) { const s = plane(0.55, ZF - ZB - 0.6, mSky, x, Y1 - 0.27, (ZF + ZB) / 2); s.rotation.x = Math.PI / 2; }
    for (const z of [-6.8, -9.8, -12.8]) { box(X1 - X0, 0.24, 0.03, mSteel, 0, Y1 - 0.4, z, { cast: false }); box(X1 - X0, 0.025, 0.16, mSteel, 0, Y1 - 0.52, z, { cast: false }); }
  }
  plane(ZF - ZB, Y1 - 0.26, mCorrWall, X1 - 0.01, (Y1 - 0.26) / 2, (ZF + ZB) / 2, -Math.PI / 2);   // lamiera sul fianco destro
  // scaffali di ferro pieni di ceppi, sul fondo
  {
    const levels = [0.05, 0.82, 1.59, 2.36];
    for (const [xa, xb] of [[X0 + 0.1, -0.4], [0.0, X1 - 0.1]]) {
      for (const xx of [xa, xb]) for (const zz of [ZB + 0.05, ZB + 0.85]) box(0.05, Y1 - 0.45, 0.05, mGalv, xx, (Y1 - 0.45) / 2, zz, { cast: false });
      for (const y of levels) {
        box(xb - xa, 0.03, 0.85, mGalv, (xa + xb) / 2, y, ZB + 0.45, { cast: false });
        let xx = xa + 0.2, i = 0;
        while (xx < xb - 0.2) {
          const r = 0.11 + 0.08 * Math.abs(Math.sin(i * 2.3 + y * 5)), L = 0.55 + 0.25 * Math.abs(Math.sin(i * 1.3 + y));
          const lg = add(new THREE.CylinderGeometry(r, r * 1.04, L, 14), mBark); lg.rotation.x = Math.PI / 2; lg.position.set(xx + r, y + r + 0.015, ZB + 0.08 + L / 2);
          const cap = add(new THREE.CircleGeometry(r * 0.96, 14), mEnd, { cast: false }); cap.position.set(xx + r, y + r + 0.015, ZB + 0.08 + L + 0.002);
          xx += 2 * r + 0.03; i++;
        }
      }
    }
    // pali lunghi appoggiati agli scaffali
    for (let i = 0; i < 14; i++) {
      const p = add(new THREE.CylinderGeometry(0.03, 0.03, 2.9, 8), mLight); p.position.set(-3.2 + i * 0.22, 1.42, ZB + 1.15); p.rotation.x = -0.28; p.rotation.z = (i % 3 - 1) * 0.05;
    }
  }
  // la parete degli attrezzi: sgorbie con il manico di legno, mazzuoli, il compasso, la maschera, la mola gialla
  {
    const zc = -10.2;
    plane(2.4, 1.5, mPly, X0 + 0.02, 1.75, zc, Math.PI / 2);
    box(0.25, 0.03, 2.1, mWood, X0 + 0.13, 1.42, zc, { cast: false });
    for (let i = 0; i < 9; i++) {
      const zz = zc - 0.9 + i * 0.22;
      const hd = add(new THREE.CylinderGeometry(0.025, 0.03, 0.16, 10), mLight, { cast: false }); hd.position.set(X0 + 0.12, 1.55, zz);
      const bl = add(new THREE.CylinderGeometry(0.008, 0.012, 0.18, 6), mSteel, { cast: false }); bl.position.set(X0 + 0.12, 1.38, zz);
    }
    for (let i = 0; i < 4; i++) { const m = add(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 14), mLight, { cast: false }); m.rotation.z = Math.PI / 2; m.position.set(X0 + 0.12, 2.15, zc - 0.6 + i * 0.32); }
    const cp = add(new THREE.CylinderGeometry(0.008, 0.008, 0.5, 6), mSteel, { cast: false }); cp.position.set(X0 + 0.06, 2.1, zc + 0.75); cp.rotation.x = 0.35;
    const cp2 = add(new THREE.CylinderGeometry(0.008, 0.008, 0.5, 6), mSteel, { cast: false }); cp2.position.set(X0 + 0.06, 2.1, zc + 0.9); cp2.rotation.x = -0.35;
    box(0.12, 0.16, 0.24, mWhite, X0 + 0.1, 2.35, zc + 0.35, { cast: false });   // la maschera
    box(0.5, 0.06, 0.9, mWood, X0 + 0.25, 0.75, zc + 0.2);                          // mensola bassa
    box(0.3, 0.26, 0.45, mYellow, X0 + 0.25, 0.91, zc + 0.2);                      // la mola gialla
    for (const dz of [-0.3, 0.3]) { const w = add(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 20), mGrey); w.rotation.x = Math.PI / 2; w.position.set(X0 + 0.25, 0.95, zc + 0.2 + dz); }
  }
  // il grande ceppo con la testa scolpita in legno chiaro (facce di sgorbia), la scultura a "I" arrugginita
  const STUMP = { x: 0.2, z: -10.4 };
  {
    const st = add(new THREE.CylinderGeometry(0.46, 0.52, 0.66, 28), mBark); st.position.set(STUMP.x, 0.33, STUMP.z);
    const top = add(new THREE.CircleGeometry(0.455, 28), mEnd, { cast: false }); top.rotation.x = -Math.PI / 2; top.position.set(STUMP.x, 0.661, STUMP.z);
    const hg = new THREE.IcosahedronGeometry(1, 2);
    const p = hg.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const f = 1 + 0.06 * Math.sin(v.x * 7.0 + v.y * 3.0) + 0.05 * Math.sin(v.z * 9.0 - v.y * 5.0);
      v.multiplyScalar(f); if (v.y < -0.55) v.y = -0.55;   // base piatta
      p.setXYZ(i, v.x * 0.3, v.y * 0.42, v.z * 0.33);
    }
    hg.computeVertexNormals();
    const mHead = chukum('#dcb48a', 'carvedHead', { tri: 2.4, normal: 0.8, mottle: 0.3, rough: 0.75, gobo: false }); mHead.flatShading = true;
    const head = add(hg, mHead); head.position.set(STUMP.x, 0.66 + 0.23, STUMP.z); head.rotation.y = 0.5;
    // trucioli sul ceppo e intorno
    const chips = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.006, 0.025), mLight, 180);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    let s = 11; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 180; i++) {
      const a = R() * Math.PI * 2, r = i < 40 ? R() * 0.4 : 0.55 + Math.sqrt(R()) * 1.6, y = i < 40 ? 0.665 : 0.006;
      e.set(R() * 0.6, R() * 3, R() * 0.6);
      m4.compose(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), q.setFromEuler(e), new THREE.Vector3(1, 1, 1).multiplyScalar(0.6 + R()));
      chips.setMatrixAt(i, m4);
    }
    chips.position.set(STUMP.x, 0, STUMP.z); chips.receiveShadow = true; group.add(chips);
    // la scultura a "I" di ferro arrugginito
    const ix = STUMP.x - 0.85, iz = STUMP.z + 0.15;
    box(0.12, 1.4, 0.12, mRust, ix, 0.78, iz);
    box(0.62, 0.09, 0.16, mRust, ix, 1.47, iz);
    box(0.7, 0.07, 0.14, mRust, ix, 0.08, iz);
    box(0.14, 0.07, 0.62, mRust, ix, 0.08, iz);
  }
  // il piano tondo di legno su un cavalletto, tavole accatastate, il telaio di tavole a terra
  { const d = add(new THREE.CylinderGeometry(0.78, 0.78, 0.07, 48), mLight); d.position.set(2.0, 0.78, -12.2);
    box(0.08, 0.74, 0.9, mWood, 1.55, 0.37, -12.2); box(0.08, 0.74, 0.9, mWood, 2.45, 0.37, -12.2); }
  for (let i = 0; i < 9; i++) box(0.26, 0.045, 2.3, mWood, 2.75 + (i % 2) * 0.02, 0.03 + i * 0.05, -7.6);
  for (const [w, d, x, z] of [[2.2, 0.06, -1.6, -6.7], [2.2, 0.06, -1.6, -8.3], [0.06, 1.6, -2.7, -7.5], [0.06, 1.6, -0.5, -7.5]]) box(w, 0.28, d, mPly, x, 0.14, z);
  // luce: i lucernari e una lampada calda
  const lt = new THREE.PointLight(0xfff1dc, 9, 11, 1.5); lt.position.set(0.4, Y1 - 0.8, -10.0); group.add(lt);
  const lt2 = new THREE.PointLight(0xffd9b0, 4, 7, 1.6); lt2.position.set(1.0, 2.2, -6.2); group.add(lt2);

  // ---------------------------------------------------------------- piano di sopra: l'ufficio
  const YF = Y1;   // piano dell'ufficio
  plane(X1 - X0, ZF - ZB, mTiles, 0, YF + 0.004, (ZF + ZB) / 2).rotation.x = -Math.PI / 2;
  { const c = plane(X1 - X0, ZF - ZB, mCeil, 0, YC - 0.002, (ZF + ZB) / 2); c.rotation.x = Math.PI / 2; }
  // intonaco tortora sulle pareti interne (tranne dove ci sono le aperture)
  const HH = YC - YF;
  plane(ZF - ZB, HH, mPlaster, X1 - 0.004, YF + HH / 2, (WC.z1 + ZB) / 2, -Math.PI / 2).scale.x = (WC.z1 - ZB) / (ZF - ZB);
  plane(X1 - X0, HH, mPlaster, 0, YF + HH / 2, ZB + 0.004, 0);
  plane(U.z0 - ZB, HH, mPlaster, X0 + 0.004, YF + HH / 2, (U.z0 + ZB) / 2, Math.PI / 2);
  plane(ZF - U.z1, HH, mPlaster, X0 + 0.004, YF + HH / 2, (ZF + U.z1) / 2, Math.PI / 2);
  plane(WC.x0 - X0, HH, mPlaster, (X0 + WC.x0) / 2, YF + HH / 2, ZF - 0.004, Math.PI).scale.x = 1;
  // la scrivania di vetro su telaio d'alluminio con i giunti di legno, davanti alla finestra d'angolo
  const DK = { x: 2.15, z: -6.95, y: YF + 0.76 };
  plane(1.7, 0.85, mDeskGlass, DK.x, DK.y, DK.z).rotation.x = -Math.PI / 2;
  for (const dx of [-0.8, 0.8]) for (const dz of [-0.38, 0.38]) {
    box(0.05, 0.76, 0.05, mAlu, DK.x + dx, YF + 0.38, DK.z + dz);
    box(0.07, 0.09, 0.07, mWood, DK.x + dx, YF + 0.62, DK.z + dz);
  }
  for (const dz of [-0.38, 0.38]) box(1.6, 0.04, 0.04, mAlu, DK.x, DK.y - 0.03, DK.z + dz);
  for (let i = 0; i < 3; i++) { const p = plane(0.3, 0.42, std('sketch', { map: sketchT(i + 3), roughness: 0.9 }), DK.x - 0.45 + i * 0.42, DK.y + 0.006 + i * 0.001, DK.z); p.rotation.x = -Math.PI / 2; p.rotation.z = (i - 1) * 0.2; }
  { const cup = add(new THREE.CylinderGeometry(0.045, 0.04, 0.12, 14), mBlack); cup.position.set(DK.x + 0.6, DK.y + 0.06, DK.z - 0.2); }
  // la sedia bianca da ufficio (tra la scrivania e la finestra) e la poltrona di legno
  {
    const cx = DK.x + 0.1, cz = DK.z + 0.75;
    box(0.5, 0.07, 0.48, mWhite, cx, YF + 0.5, cz); box(0.5, 0.55, 0.06, mWhite, cx, YF + 0.85, cz + 0.24);
    box(0.06, 0.45, 0.06, mAlu, cx, YF + 0.25, cz);
    for (let i = 0; i < 5; i++) { const a = i * 1.2566; box(0.32, 0.03, 0.04, mAlu, cx + Math.cos(a) * 0.16, YF + 0.04, cz + Math.sin(a) * 0.16).rotation.y = -a; }
    const ax = 0.55, az = -8.1;
    box(0.62, 0.06, 0.6, mWood, ax, YF + 0.38, az); box(0.62, 0.42, 0.06, mWood, ax, YF + 0.62, az - 0.3);
    for (const dx of [-0.29, 0.29]) { box(0.05, 0.5, 0.62, mWood, ax + dx, YF + 0.3, az); }
    box(0.56, 0.08, 0.52, mBlueSofa, ax, YF + 0.44, az + 0.02);
  }
  // disegni appesi accanto alla finestra
  for (let i = 0; i < 3; i++) plane(0.42, 0.56, std('sketch', { map: sketchT(i + 9), roughness: 0.9 }), -0.25 + i * 0.0 + (i - 1) * 0.5, YF + 1.85 + (i === 1 ? 0.15 : 0), ZF - 0.006, Math.PI);
  // il tavolo tondo di legno con le sedie nere, sotto la grande lampada di carta
  {
    const tx = -1.75, tz = -7.4;
    const tp = add(new THREE.CylinderGeometry(0.72, 0.72, 0.05, 48), mWood); tp.position.set(tx, YF + 0.75, tz);
    const ft = add(new THREE.CylinderGeometry(0.08, 0.1, 0.72, 16), mWood); ft.position.set(tx, YF + 0.37, tz);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + 0.4, cx = tx + Math.cos(a) * 0.95, cz = tz + Math.sin(a) * 0.95;
      box(0.42, 0.04, 0.42, mBlack, cx, YF + 0.45, cz).rotation.y = -a;
      const bk = box(0.42, 0.42, 0.04, mBlack, cx + Math.cos(a) * 0.2, YF + 0.68, cz + Math.sin(a) * 0.2); bk.rotation.y = -a + Math.PI / 2;
      for (const s of [-1, 1]) box(0.03, 0.45, 0.03, mBlack, cx + s * 0.16 * Math.sin(a), YF + 0.22, cz - s * 0.16 * Math.cos(a));
    }
    const ln = add(new THREE.SphereGeometry(0.48, 32, 20), mLantern, { cast: false }); ln.position.set(tx, YC - 1.05, tz);
    box(0.01, 0.55, 0.01, mSteel, tx, YC - 0.3, tz, { cast: false });
  }
  // l'albero sottile in vaso, vicino alla finestrella
  {
    const px = -3.1, pz = -5.75;
    const pot = add(new THREE.CylinderGeometry(0.24, 0.18, 0.42, 20), chukum('#a65a37', 'pot', { tri: 1, normal: 0.4, mottle: 0.3, rough: 0.9, gobo: false })); pot.position.set(px, YF + 0.21, pz);
    const mLeaf = std('leafy', { color: 0x5f8a3a, roughness: 0.7, side: THREE.DoubleSide });
    const tr = add(new THREE.CylinderGeometry(0.012, 0.02, 2.5, 6), mWood); tr.position.set(px, YF + 1.6, pz); tr.rotation.z = 0.05;
    for (let i = 0; i < 26; i++) {
      const y = YF + 1.6 + (i / 26) * 1.3, a = i * 2.4;
      const lf = add(new THREE.PlaneGeometry(0.34, 0.12), mLeaf, { cast: false });
      lf.position.set(px + Math.cos(a) * 0.22, y, pz + Math.sin(a) * 0.22); lf.rotation.set(0.3, -a, 0.4);
    }
  }
  // scaffali metallici sul fondo: plastici bianchi e di legno, le cassette verdi in basso
  {
    const xa = X0 + 0.15, xb = 0.6, zz = ZB + 0.25, levels = [YF + 0.08, YF + 0.62, YF + 1.16, YF + 1.7, YF + 2.24];
    for (const xx of [xa, (xa + xb) / 2, xb]) for (const dz of [-0.2, 0.2]) box(0.04, 2.6, 0.04, mGalv, xx, YF + 1.3, zz + dz, { cast: false });
    levels.forEach((y, li) => {
      box(xb - xa, 0.025, 0.45, mGalv, (xa + xb) / 2, y, zz, { cast: false });
      if (li === 0) { for (let k = 0; k < 4; k++) box(0.95, 0.38, 0.4, mGreen, xa + 0.55 + k * 1.02, y + 0.2, zz); return; }
      let x = xa + 0.15, k = 0;
      while (x < xb - 0.3) {
        const w = 0.18 + 0.2 * Math.abs(Math.sin(k * 2.1 + li)), h = 0.12 + 0.22 * Math.abs(Math.sin(k * 1.7 + li * 2));
        box(w, h, 0.26, (k + li) % 3 ? mWhite : mPly, x + w / 2, y + 0.013 + h / 2, zz);
        x += w + 0.12; k++;
      }
    });
  }
  // la libreria bianca con le bottiglie di vetro, il divano blu
  box(2.0, 0.9, 0.38, mWhite, 2.4, YF + 0.45, ZB + 0.22);
  for (let i = 0; i < 3; i++) { const b = add(new THREE.CylinderGeometry(0.08, 0.08, 0.3, 16), mGlass); b.position.set(1.8 + i * 0.25, YF + 1.05, ZB + 0.22); }
  box(1.9, 0.42, 0.85, mBlueSofa, 2.4, YF + 0.21, ZB + 1.1);
  box(1.9, 0.45, 0.2, mBlueSofa, 2.4, YF + 0.62, ZB + 0.72);
  // il climatizzatore
  box(0.9, 0.3, 0.22, mWhite, X0 + 0.12, YC - 0.5, -8.4, { cast: false }).rotation.y = Math.PI / 2;
  // luce calda dell'ufficio
  const lo = new THREE.PointLight(0xffe0bc, 10, 11, 1.5); lo.position.set(-0.4, YC - 0.9, -8.6); group.add(lo);

  // ---------------------------------------------------------------- la parete dei lavori (fianco destro dell'ufficio)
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
  const mFrame = chukum('#2c1d15', 'frame', { tri: 1, normal: 0.2, mottle: 0.1, rough: 0.6, gobo: false });
  const works = [];
  {
    const { x, zc, yc, w, h, g } = WORKS;
    OBRAS.slice(0, 9).forEach((o, i) => {
      const c = i % 3, r = Math.floor(i / 3);
      const z = zc + (1 - c) * (w + g), y = yc + (1 - r) * (h + g);   // (dopo lo specchio si legge da sinistra a destra)
      box(0.03, h + 0.06, w + 0.06, mFrame, x - 0.005, y, z, { cast: false });
      const ph = plane(w, h, photoMat(o.photos[0], w / h), x - 0.025, y, z, -Math.PI / 2);
      ph.userData.obra = i;
      works.push(ph);
    });
  }
  // come nella realtà (video): la scala esterna sta sul fianco destro e sale verso il fondo, la porta col vetrocemento
  // accanto al suo piede, la finestra d'angolo in alto a sinistra. Il disegno qui sopra è speculare: lo si specchia in x.
  for (const o of group.children.slice(first)) {
    o.position.x *= -1; o.rotation.y *= -1; o.rotation.z *= -1;
    if (o.geometry && o.geometry.type === 'ExtrudeGeometry') o.scale.x *= -1;   // forme disegnate in coordinate assolute
  }
  return { works };
}
