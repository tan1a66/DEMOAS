// Las cuatro páginas (#/historia, #/servicios, #/reserva, #/contacto) y el camino de vuelta a la
// fachada. Entre una y otra pasa un velo de papel; desde la fachada, la cámara entra por el arco.
import gsap from 'gsap';

const IDS = ['historia', 'servicios', 'reserva', 'contacto'];
const TITLES = { historia: 'Nuestra historia', servicios: 'Servicios', reserva: 'Reserva', contacto: 'Contacto' };
const WHATSAPP = '5210000000000'; // número provisional: cambiarlo aquí y en index.html

export const createPages = ({ reduced, lenis, ready, onShowIntro, onHideIntro }) => {
  const html = document.documentElement;
  const wrap = document.getElementById('pages');
  const veil = document.getElementById('veil');
  const mini = document.getElementById('mini');
  const baseTitle = document.title;
  const parse = () => {
    const m = location.hash.match(/^#\/(\w+)/);
    return m && IDS.includes(m[1]) ? m[1] : null;
  };
  const startsOnPage = !!parse();
  let nav = null;
  let current = null; // null = la fachada (o la apertura)
  let busy = false;

  const toTop = () => {
    lenis?.scrollTo(0, { immediate: true, force: true });
    window.scrollTo(0, 0);
  };
  const veilTo = (v, d) => gsap.to(veil, { opacity: v, duration: reduced ? Math.min(d, 0.2) : d, ease: v ? 'sine.in' : 'sine.out', overwrite: true }).then();

  const showPage = (id) => {
    if (current === null) onHideIntro();
    html.classList.add('on-page');
    let el = null;
    for (const p of wrap.querySelectorAll('.page')) {
      p.hidden = p.dataset.page !== id;
      if (!p.hidden) el = p;
    }
    for (const a of mini.querySelectorAll('[data-page]')) {
      if (a.dataset.page === id) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
    current = id;
    toTop();
    lenis?.resize();
    document.title = `${TITLES[id]} · Casa Näwi`;
    el.querySelector('h1')?.focus({ preventScroll: true });
    if (!reduced) {
      gsap.fromTo(
        el.querySelectorAll('.page__head > *, .page__head + *'),
        { y: 22, opacity: 0 },
        { y: 0, opacity: 1, duration: 1, stagger: 0.08, ease: 'power3.out', delay: 0.15, clearProps: 'transform,opacity' }
      );
    }
  };

  const open = async (id, { from = 'page', push = true } = {}) => {
    if (busy || id === current) return;
    busy = true;
    if (push) history.pushState(null, '', `#/${id}`);
    if (from === 'facade' && current === null && !reduced) {
      const fly = nav.fly(id);
      await new Promise((r) => setTimeout(r, 620));
      await veilTo(1, 0.5);
      await fly;
    } else await veilTo(1, 0.35);
    showPage(id);
    nav.reset();
    await veilTo(0, 0.7);
    busy = false;
  };

  const home = async ({ push = true } = {}) => {
    if (busy || current === null) return;
    busy = true;
    const last = current;
    if (push) history.pushState(null, '', location.pathname + location.search);
    await veilTo(1, 0.35);
    html.classList.remove('on-page');
    for (const p of wrap.querySelectorAll('.page')) p.hidden = true;
    current = null;
    document.title = baseTitle;
    onShowIntro();
    const out = nav.unfly(last);
    await veilTo(0, 0.55);
    await out;
    busy = false;
  };

  // enlaces internos (#/…) fuera de la fachada: menú pequeño, pie, botones
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#/"]');
    if (!a || a.closest('.facade')) return;
    e.preventDefault();
    const id = a.getAttribute('href').slice(2);
    if (IDS.includes(id)) open(id);
    else home();
  });
  addEventListener('popstate', () => {
    const id = parse();
    if (id) open(id, { push: false });
    else home({ push: false });
  });

  // "Avísame cuando abramos": sin servidor, se manda por WhatsApp con su nombre
  document.getElementById('notify')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = new FormData(e.target).get('nombre')?.toString().trim();
    const text = `Hola Casa Näwi, soy ${name || 'yo'}. Avísenme cuando abran, por favor.`;
    window.open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  });

  return {
    startsOnPage,
    setNav: (n) => (nav = n),
    open,
    home,
    get current() {
      return current;
    },
    // enlace directo a una página: se abre sin la apertura (tras un velo, hasta que llegan los estilos)
    async start() {
      if (!startsOnPage) return;
      gsap.set(veil, { opacity: 1 });
      showPage(parse());
      await ready;
      veilTo(0, 0.6);
    },
  };
};
