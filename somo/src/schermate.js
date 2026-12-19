import { risorsa } from './risorse.js';
// Impaginazione delle schermate (HTML sopra la scena 3D).
// Ogni elemento con data-r="n" compare al clic n della schermata (0 = subito).
import QRCode from 'qrcode';
import { conteggi, COLORI_STATO, dataDisponibilita } from './sito.js';
import { RENDER } from './immagini.js';

const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** Testo con *evidenziato* e a capo. */
export const fmt = (s = '') => esc(s).replace(/\*([^*]+)\*/g, '<em>$1</em>').replace(/\n/g, '<br>');

export const percorsoImmagine = (id) => risorsa(id.includes('/') ? id : `img/${id}.jpg`);

let ETICHETTE = {};
let CONTATTI = {};
let QR_SVG = '';

/** Il QR porta alla prenotazione se c'è il link, altrimenti a WhatsApp. */
export async function preparaQR(contatti) {
  const link = contatti.LINK_PRENOTAZIONE || contatti.WHATSAPP_LINK;
  QR_SVG = await QRCode.toString(link, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#14202A', light: '#E9DFCC' } });
  return QR_SVG;
}

function sostituisci(s) {
  const c = conteggi();
  return s.replace('{disponibili}', c.disponibili).replace('{riservati}', c.riservati)
    .replace('{venduti}', c.venduti).replace('{data}', dataDisponibilita(document.documentElement.lang || 'it'));
}

const r = (n) => ` data-r="${n}"`;
const se = (v, html) => (v ? html : '');

function figura(im, n = 0, classe = '') {
  if (!im) return '';
  const id = typeof im === 'string' ? im : im.img;
  const did = typeof im === 'string' ? '' : im.didascalia;
  const isRender = RENDER.has(id);
  return `<figure class="figura ${classe}"${r(n)}>
    <img src="${percorsoImmagine(id)}" alt="" decoding="async">
    ${se(isRender, `<span class="etichetta-render">${esc(ETICHETTE.render)}</span>`)}
    ${se(did, `<figcaption>${fmt(did)}</figcaption>`)}
  </figure>`;
}

function media(immagini = [], n = 0, classe = '') {
  if (!immagini.length) return '';
  return `<div class="media media-${Math.min(immagini.length, 3)} ${classe}">${immagini.map((im) => figura(im, n)).join('')}</div>`;
}

const testa = (d) => `
  ${se(d.sopra, `<p class="sopra"${r(0)}>${fmt(d.sopra)}</p>`)}
  ${se(d.titolo, `<h1 class="titolo"${r(0)}>${fmt(d.titolo)}</h1>`)}
  ${se(d.testo, `<p class="testo"${r(0)}>${fmt(d.testo)}</p>`)}`;

const ICONE = { ok: '✓', attenzione: '!', no: '✕' };

// Ogni tipo restituisce { html, colonna } dove colonna è la larghezza del pannello scuro a sinistra (0 = nessuno).
const TIPI = {
  vuota: () => ({ html: '', colonna: 0 }),

  titolo: (d) => ({
    colonna: 820,
    html: `<div class="col">
      ${testa(d)}
      ${se(d.sotto, `<p class="sotto"${r(0)}>${fmt(d.sotto)}</p>`)}
      ${se(d.voci, `<ul class="punti">${(d.voci || []).map((v, i) => `<li${r(i + 1)}>${fmt(v)}</li>`).join('')}</ul>`)}
    </div>`,
  }),

  tappe: (d) => ({
    colonna: 900,
    html: `<div class="col">
      <h1 class="titolo"${r(0)}>${fmt(d.titolo)}</h1>
      <ol class="tappe">${d.voci.map((v, i) => `<li${r(i + 1)}><span class="num">${esc(v.numero)}</span><div><h3>${fmt(v.titolo)}</h3><p>${fmt(v.testo)}</p></div></li>`).join('')}</ol>
    </div>`,
  }),

  frase: (d) => ({
    colonna: 0, velo: 0.94,
    html: `<div class="centro">
      ${se(d.sopra, `<p class="sopra"${r(0)}>${fmt(d.sopra)}</p>`)}
      <h1 class="frase"${r(0)}>${fmt(d.titolo)}</h1>
      ${se(d.sotto, `<p class="sotto"${r(d.sottoDopo ? 1 : 0)}>${fmt(d.sotto)}</p>`)}
    </div>`,
  }),

  elenco: (d) => {
    const n = d.voci.length;
    return {
      colonna: d.immagine ? 820 : 900,
      html: `<div class="col">
        ${testa(d)}
        <ul class="${d.numerato ? 'numerato' : 'punti'}">${d.voci.map((v, i) => {
          const t = typeof v === 'string' ? fmt(v) : `<strong>${fmt(v.titolo)}</strong><small>${fmt(v.testo)}</small>`;
          return `<li${r(i + 1)}>${se(d.numerato, `<span class="num">${i + 1}</span>`)}<span>${t}</span></li>`;
        }).join('')}</ul>
        ${se(d.nota, `<p class="nota"${r(n + 1)}>${fmt(d.nota)}</p>`)}
      </div>
      ${d.immagine ? media([d.immagine]) : ''}`,
    };
  },

  destinazione: (d) => ({
    colonna: 920,
    html: `<div class="col destinazione">
      ${se(d.badge, `<p class="badge"${r(0)}>${fmt(d.badge)}</p>`)}
      <h1 class="titolo"${r(0)}>${fmt(d.nome)}</h1>
      ${se(d.sottotitolo, `<p class="testo"${r(0)}>${fmt(d.sottotitolo)}</p>`)}
      <dl class="criteri"${r(0)}>${d.criteri.map(([g, k, v]) => `
        <div class="criterio ${g}"><dt><b>${ICONE[g]}</b>${fmt(k)}</dt><dd>${fmt(v)}</dd></div>`).join('')}
      </dl>
    </div>`,
  }),

  tabella: (d) => ({
    colonna: 1280,
    html: `<div class="col">
      ${testa(d)}
      <div class="tabella">
        <div class="riga intestazione"${r(0)}>${d.colonne.map((c) => `<span>${fmt(c)}</span>`).join('')}</div>
        ${d.righe.map((riga, i) => `<div class="riga"${r(i + 1)}>${riga.map((c) => `<span>${fmt(c)}</span>`).join('')}</div>`).join('')}
      </div>
      ${se(d.nota, `<p class="nota"${r(d.righe.length + 1)}>${fmt(d.nota)}</p>`)}
    </div>`,
  }),

  tempesta: (d) => ({
    colonna: 820,
    html: `<div class="col">
      ${testa(d)}
      <ol class="grandi">${d.voci.map((v, i) => `<li${r(i + 1)}>${fmt(v.titolo)}</li>`).join('')}</ol>
    </div>
    ${d.voci.map((v, i) => media(v.immagini || [], i + 1, 'sovrapposta')).join('')}`,
  }),

  dati: (d) => ({
    colonna: 1080,
    html: `<div class="col">
      ${testa(d)}
      <div class="dati">${d.voci.map((v, i) => `
        <div class="dato"${r(i + 1)}><p class="etichetta">${fmt(v.etichetta)}</p><p class="valore">${fmt(v.valore)}</p><p class="spiega">${fmt(v.testo)}</p></div>`).join('')}
      </div>
      ${se(d.fonti, `<p class="fonti"${r(0)}>${fmt(d.fonti)}</p>`)}
    </div>`,
  }),

  galleria: (d) => ({
    colonna: 640,
    salta: !(d.immagini && d.immagini.length),
    html: `<div class="col">${testa(d)}</div>${media(d.immagini || [])}`,
  }),

  immagini: (d) => {
    const n = (d.voci || []).length;
    return {
      colonna: 760,
      html: `<div class="col">
        ${testa(d)}
        ${se(n, `<ul class="punti">${(d.voci || []).map((v, i) => `<li${r(i + 1)}>${fmt(v)}</li>`).join('')}</ul>`)}
        ${se(d.nota, `<p class="nota"${r(n + 1)}>${fmt(d.nota)}</p>`)}
      </div>
      ${media(d.immagini, 0, d.grande ? 'grande' : '')}`,
    };
  },

  profili: (d) => ({
    colonna: 1180,
    html: `<div class="col">
      ${testa(d)}
      <div class="profili">${d.voci.map((v, i) => `<div class="profilo"${r(i + 1)}><span class="num">${i + 1}</span>${fmt(v)}</div>`).join('')}</div>
      <ul class="domande"${r(d.voci.length + 1)}>${d.domande.map((q) => `<li>${fmt(q)}</li>`).join('')}</ul>
      <div class="nota-dato${d.nota.daVerificare ? ' da-verificare' : ''}"${r(d.voci.length + 2)}>
        <p>${fmt(d.nota.testo)}</p><p class="fonti">${fmt(d.nota.fonte)}</p>
      </div>
    </div>`,
  }),

  fasce: (d) => ({
    colonna: 760,
    html: `<div class="col">
      ${testa(d)}
      <ol class="fasce">${d.voci.map((v, i) => `<li${r(i + 1)}><span class="num">${i + 1}</span>${fmt(v.titolo)}</li>`).join('')}</ol>
      <div class="pila">${d.voci.map((v, i) => figura(v.img, i + 1, 'in-pila')).join('')}</div>
    </div>`,
  }),

  documenti: (d) => ({
    colonna: 1060,
    html: `<div class="col">
      ${testa(d)}
      <ol class="documenti">${d.voci.map((v, i) => `<li${r(i + 1)}><span class="num">${i + 1}</span><div><h3>${fmt(v.titolo)}</h3><p>${fmt(v.testo)}</p></div></li>`).join('')}</ol>
    </div>
    <div class="media media-1 pila-media">${d.voci.map((v, i) => figura(v.img, i + 1, 'in-pila documento')).join('')}</div>`,
  }),

  checklist: (d) => {
    const g = d.gruppi || 1, per = Math.ceil(d.voci.length / g);
    return {
      colonna: 1400,
      html: `<div class="col">
        ${testa(d)}
        <ul class="checklist">${d.voci.map((v, i) => `<li${r(Math.floor(i / per) + 1)}><b>✓</b>${fmt(v)}</li>`).join('')}</ul>
      </div>`,
    };
  },

  permessi: (d) => ({
    colonna: 1060,
    html: `<div class="col">
      ${testa(d)}
      <ol class="permessi">${d.voci.map((v, i) => `<li${r(i + 1)}><b>✓</b><div><h3>${fmt(v.titolo)}</h3><p>${fmt(v.stato)} · ${fmt(v.data)}</p></div></li>`).join('')}</ol>
      ${d.cta ? `<div class="cta"${r(d.voci.length + 1)}><p class="cta-titolo">${fmt(d.cta.titolo)}</p><p>${fmt(d.cta.testo)}</p></div>` : ''}
    </div>
    <div class="media media-1 pila-media">${d.voci.map((v, i) => figura(v.img, i + 1, 'in-pila documento')).join('')}</div>`,
  }),

  persona: (d) => ({
    colonna: 820,
    html: `<div class="col">
      <p class="sopra"${r(0)}>${fmt(d.luogo)}</p>
      <h1 class="nome"${r(0)}>${fmt(d.nome)}</h1>
      <p class="ruolo"${r(0)}>${fmt(d.ruolo)}</p>
    </div>
    ${media([d.img], 0, 'ritratto')}`,
  }),

  notizie: (d) => ({
    colonna: 820,
    html: `<div class="col">
      ${testa(d)}
      <ul class="punti">${d.voci.map((v, i) => `<li${r(i + 1)}>${fmt(v)}</li>`).join('')}</ul>
      <div class="focus"${r(d.voci.length + 1)}><p class="sopra">${fmt(d.focus.titolo)}</p>
        <div class="chips">${d.focus.voci.map((v) => `<span>${fmt(v)}</span>`).join('')}</div></div>
    </div>
    ${media(d.immagini)}`,
  }),

  nascita: (d) => ({
    colonna: 0, velo: 0.96,
    html: `<div class="centro nascita">
      <p class="frase piccola"${r(0)}>${fmt(d.titolo)}</p>
      <div class="logo-agave"${r(1)}>
        <p class="sotto">${fmt(d.sotto)}</p>
        <div class="agave">${AGAVE}</div>
        <div class="logo-somo"><img src="${risorsa('img/somo-logo-sabbia.svg')}" alt="SOMO"></div>
      </div>
    </div>`,
  }),

  contatore: (d) => {
    const c = conteggi();
    const leg = ['disponibile', 'riservato', 'venduto'];
    return {
      colonna: 760,
      html: `<div class="col">
        <h1 class="titolo"${r(0)}>${fmt(d.titolo)}</h1>
        <p class="numero-grande"${r(0)}><em>${sostituisci(d.numero)}</em></p>
        <p class="testo"${r(0)}>${fmt(d.etichetta)}</p>
        <ul class="legenda"${r(1)}>${d.legenda.map((l, i) => `<li><i style="background:${COLORI_STATO[leg[i]]}"></i>${fmt(sostituisci(l))}</li>`).join('')}</ul>
        <p class="fonti"${r(1)}>${fmt(sostituisci(d.aggiornamento))}</p>
      </div>`,
      _c: c,
    };
  },

  luogo: (d) => {
    const n = (d.voci || []).length;
    return {
      colonna: 760,
      html: `<div class="col luogo">
        ${testa(d)}
        ${se(n, `<ul class="chips">${(d.voci || []).map((v, i) => `<li${r(i + 1)}>${fmt(v)}</li>`).join('')}</ul>`)}
        <div class="immagini-colonna n${Math.min(2, d.immagini.length)}">${d.immagini.slice(0, 2).map((im) => figura(im, 0)).join('')}</div>
      </div>`,
    };
  },

  'linea-tempo': (d) => ({
    colonna: 0,
    html: `<div class="banda-tempo">
      <h1 class="titolo"${r(0)}>${fmt(d.titolo)}</h1>
      <div class="linea"${r(0)}>
        <div class="estremo inizio"><span>${fmt(d.inizio)}</span></div>
        <div class="estremo fine"><span>${fmt(d.fine)}</span><small>${fmt(d.fineEtichetta)}</small></div>
        <div class="tratto"></div>
        ${d.fasi.map((f, i) => `<div class="fase" style="--i:${i}"${r(i + 1)}><i></i><h3>${fmt(f.titolo)}</h3><p>${fmt(f.testo)}</p></div>`).join('')}
      </div>
      ${se(d.nota, `<p class="nota"${r(d.fasi.length + 1)}>${fmt(d.nota)}</p>`)}
    </div>`,
  }),

  prezzo: (d) => ({
    colonna: 0,
    html: `<div class="libero prezzo">
      <p class="sopra"${r(0)}>${fmt(d.etichetta)}</p>
      <p class="numero-grande"${r(0)}><em>${fmt(d.valore)}</em> <span>${fmt(d.unita)}</span></p>
      <div class="riferimento"${r(1)}>
        <p class="sopra">${fmt(d.riferimento.etichetta)}</p>
        <p class="riga-rif"><span>${fmt(d.riferimento.m2)}</span><span class="trattino"></span><span><em>${fmt(d.riferimento.prezzo)}</em></span></p>
      </div>
      <p class="testo"${r(2)}>${fmt(d.nota)}</p>
    </div>`,
  }),

  scenari: (d) => ({
    colonna: 0,
    html: `<div class="libero scenari">
      <h1 class="titolo"${r(0)}>${fmt(d.titolo)}</h1>
      <div class="tre">${d.voci.map((v, i) => `
        <div class="scenario${i === 0 ? ' prudente' : ''}"${r(i + 1)}>
          <p class="sopra">${fmt(v.nome)}</p>
          <p class="m2">${fmt(v.prezzoM2)}</p>
          <p class="etichetta">${fmt(d.etichettaValore)}</p>
          <p class="valore">${fmt(v.valore)}</p>
          <p class="etichetta">${fmt(d.etichettaCrescita)}</p>
          <p class="crescita">${fmt(v.crescita)}</p>
        </div>`).join('')}
      </div>
      <p class="garanzia"${r(0)}>${fmt(d.spiegazione)} <strong>${fmt(d.garanzia)}</strong></p>
      ${se(d.cta, `<p class="cta-riga"${r(d.voci.length + 1)}>${fmt(d.cta)}</p>`)}
    </div>`,
  }),

  grafico: (d) => ({ colonna: 0, html: grafico(d) }),

  vantaggi: (d) => ({
    colonna: 0,
    html: `<div class="libero vantaggi">
      <h1 class="titolo"${r(0)}>${fmt(d.titolo)}</h1>
      <ol class="righe-valore">${d.voci.map((v, i) => `
        <li${r(i + 1)}><div><h3>${fmt(v.titolo)}</h3><p>${fmt(v.testo)}</p>${se(v.nota, `<p class="nota-piccola">${fmt(v.nota)}</p>`)}</div>
        <span class="importo">${fmt(v.valore)}</span></li>`).join('')}
      </ol>
    </div>`,
  }),

  speciali: (d) => ({
    colonna: 0,
    html: `<div class="libero speciali">
      <p class="sopra accento"${r(0)}>${fmt(d.sopra)}</p>
      <h1 class="titolo"${r(0)}>${fmt(d.titolo)}</h1>
      <div class="due">
        ${d.voci.map((v, i) => `${i ? `<p class="oppure"${r(2)}>${fmt(d.oppure)}</p>` : ''}
          <div class="speciale"${r(i + 1)}>${figura(v.img, i + 1)}<h3>${fmt(v.titolo)}</h3>${se(v.testo, `<p>${fmt(v.testo)}</p>`)}<p class="importo">${fmt(v.valore)}</p></div>`).join('')}
      </div>
      <p class="nota"${r(3)}>${fmt(d.nota)}</p>
    </div>`,
  }),

  offerta: (d) => ({
    colonna: 0,
    html: `<div class="libero offerta">
      <h1 class="titolo"${r(0)}>${fmt(d.titolo)}</h1>
      <p class="sopra"${r(0)}>${fmt(d.sopra)}</p>
      <ul class="conto"${r(0)}>${d.righe.map(([a, b]) => `<li><span>${fmt(a)}</span><span>${fmt(b)}</span></li>`).join('')}</ul>
      <div class="totale"${r(1)}><span>${fmt(d.totale[0])}</span><span><em>${fmt(d.totale[1])}</em></span></div>
      <p class="testo"${r(1)}>${fmt(d.vantaggi)}</p>
    </div>`,
  }),

  passi: (d) => ({
    colonna: 820,
    html: `<div class="col">
      <h1 class="titolo"${r(0)}>${fmt(d.titolo)}</h1>
      <ol class="passi">${d.voci.map((v, i) => `<li class="${v.numero ? '' : 'senza-numero'}"${r(i + 1)}>${se(v.numero, `<span class="sopra">${fmt(v.numero)}</span>`)}<h3>${fmt(v.titolo)}</h3></li>`).join('')}</ol>
    </div>`,
  }),

  prenotazioni: (d) => ({
    colonna: 1100,
    html: `<div class="col">
      <p class="sopra"${r(0)}>${fmt(d.sopra)}</p>
      <h1 class="titolo"${r(0)}>${fmt(d.titolo)}</h1>
      <p class="da-prezzo"${r(1)}>${fmt(d.da)} <em>${fmt(d.prezzo)}</em></p>
      <p class="testo"${r(1)}>${fmt(d.consegna)}</p>
      <div class="mini-scenari"${r(2)}>
        <p class="etichetta">${fmt(d.scenariTitolo)}</p>
        <div>${d.scenari.map(([a, b]) => `<span><small>${fmt(a)}</small>${fmt(b)}</span>`).join('')}</div>
        <p class="garanzia">${fmt(d.garanzia)}</p>
      </div>
      <p class="nota"${r(3)}>${fmt(d.nota)}</p>
    </div>`,
  }),

  finanziamento: (d) => ({
    colonna: 1100,
    html: `<div class="col">
      <h1 class="titolo"${r(0)}>${fmt(d.titolo)}</h1>
      <div class="cifre">${d.voci.map((v, i) => `<div${r(i + 1)}><p class="valore"><em>${fmt(v.valore)}</em></p><p>${fmt(v.testo)}</p></div>`).join('')}</div>
      <p class="nota"${r(d.voci.length + 1)}>${fmt(d.nota)}</p>
    </div>`,
  }),

  chiusura: (d) => {
    const qr = QR_SVG;
    return {
      colonna: 0,
      html: `<div class="chiusura">
        <div class="testo-chiusura">
          <h1 class="frase"${r(0)}>${fmt(d.titolo)}</h1>
          <p class="sotto"${r(0)}>${fmt(d.sotto)}</p>
          <p class="contatto"${r(0)}>WhatsApp <strong>${esc(CONTATTI.WHATSAPP)}</strong></p>
          ${se(CONTATTI.EMAIL_ALESSIA, `<p class="contatto"${r(0)}>${esc(CONTATTI.EMAIL_ALESSIA)}</p>`)}
        </div>
        <div class="qr"${r(0)}>${qr}<p>${fmt(CONTATTI.LINK_PRENOTAZIONE ? d.qrEtichettaPrenotazione : d.qrEtichetta)}</p></div>
      </div>`,
    };
  },
};

function grafico(d) {
  const W = 1100, H = 560, max = 350, pad = { l: 120, r: 60, t: 40, b: 90 };
  const x = (i) => pad.l + (i * (W - pad.l - pad.r)) / (d.punti.length - 1);
  const y = (v) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  const assi = [0, 100, 200, 300].map((v) => `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(v)}" y2="${y(v)}" class="griglia"/><text x="${pad.l - 24}" y="${y(v) + 10}" text-anchor="end">${v}</text>`).join('');
  const linea = d.punti.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.valore)}`).join(' ');
  const punti = d.punti.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.valore)}" r="10" class="${i === 0 ? 'primo' : ''}"/><text x="${x(i)}" y="${H - 30}" text-anchor="middle">${esc(p.etichetta)}</text><text x="${x(i)}" y="${y(p.valore) - 26}" text-anchor="middle" class="val">${p.valore} €</text>`).join('');
  return `<div class="libero grafico">
    <h1 class="titolo"${r(0)}>${fmt(d.titolo)}</h1>
    <p class="sopra"${r(0)}>${fmt(d.asse)}</p>
    <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"${r(0)}>${assi}<path d="${linea}" class="linea"/>${punti}</svg>
    <div class="note-grafico">${d.noteGrafico.map((n, i) => `<p class="${n.daVerificare ? 'da-verificare' : ''}"${r(i + 1)}>${fmt(n.testo)}</p>`).join('')}</div>
    <p class="garanzia"${r(0)}>${fmt(d.garanzia)}</p>
  </div>`;
}

// Henequén (agave) a rosetta, disegnato a tratto come un'incisione.
const AGAVE = (() => {
  const foglie = [-62, -40, -20, 0, 20, 40, 62, -78, 78];
  const path = (ang, lung, larg) => {
    const r = (ang * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
    const p = (x, y) => `${(200 + x * c - y * s).toFixed(1)} ${(190 - x * s - y * c).toFixed(1)}`;
    // foglia: da (0,0) alla punta (0,lung), larga larg
    return `<path d="M${p(-larg, 0)} C ${p(-larg * 1.1, lung * 0.45)} ${p(-larg * 0.35, lung * 0.85)} ${p(0, lung)} C ${p(larg * 0.35, lung * 0.85)} ${p(larg * 1.1, lung * 0.45)} ${p(larg, 0)}"/>
      <path d="M${p(0, 6)} L ${p(0, lung * 0.92)}" opacity=".55" stroke-width="1"/>`;
  };
  const corpo = foglie.map((a, i) => path(a, i > 6 ? 105 : 170 - Math.abs(a) * 0.9, i > 6 ? 9 : 13)).join('');
  return `<svg viewBox="0 0 400 200" width="300" height="150" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round">${corpo}</svg>`;
})();

/** Crea il DOM di una schermata. Restituisce { el, passi, colonna, velo, salta }. */
export function creaSchermata(dati, etichette, contatti) {
  ETICHETTE = etichette; CONTATTI = contatti;
  const tipo = TIPI[dati.tipo];
  if (!tipo) throw new Error(`Tipo di schermata sconosciuto: ${dati.tipo} (${dati.id})`);
  const out = tipo(dati);
  const el = document.createElement('section');
  el.className = `schermata t-${dati.tipo}`;
  el.dataset.id = dati.id;
  el.style.setProperty('--colonna', `${out.colonna}px`);
  el.innerHTML = out.html;
  let passi = 0;
  el.querySelectorAll('[data-r]').forEach((n) => { passi = Math.max(passi, Number(n.dataset.r)); });
  return { el, passi, colonna: out.colonna, velo: out.velo || 0, salta: !!out.salta };
}
