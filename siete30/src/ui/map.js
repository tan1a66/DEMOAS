import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { LOCATIONS } from '../data/content.js';

// Mapa vectorial sin clave (OpenFreeMap) reteñido en negro cálido con calles en oro apagado.
// Se importa bajo demanda (solo cuando la sección Sucursales se acerca).
const STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';

const recolor = (style) => {
  for (const l of style.layers) {
    const id = l.id;
    const p = (l.paint = l.paint || {});
    const lay = (l.layout = l.layout || {});
    if (l.type === 'background') p['background-color'] = '#121110';
    else if (l.type === 'fill') {
      delete p['fill-pattern'];
      if (/water/.test(id)) p['fill-color'] = '#0b1414';
      else if (/park|landcover|grass|wood|landuse/.test(id)) p['fill-color'] = '#151413';
      else if (/building/.test(id)) {
        p['fill-color'] = '#1b1a18';
        p['fill-outline-color'] = '#23211e';
      } else p['fill-color'] = '#141312';
    } else if (l.type === 'fill-extrusion') {
      lay.visibility = 'none';
    } else if (l.type === 'line') {
      delete p['line-pattern'];
      if (/water|river|stream|canal/.test(id)) p['line-color'] = '#10201f';
      else if (/rail|transit/.test(id)) p['line-color'] = '#26231f';
      else if (/boundary|admin/.test(id)) p['line-color'] = '#2a2620';
      else if (/casing/.test(id)) p['line-color'] = '#171614';
      else if (/motorway|trunk|primary/.test(id)) p['line-color'] = '#5a4a30';
      else if (/secondary|tertiary/.test(id)) p['line-color'] = '#3c3326';
      else p['line-color'] = '#2a2620';
    } else if (l.type === 'symbol') {
      if (/poi|housenumber/.test(id)) lay.visibility = 'none';
      if (lay['text-field']) {
        p['text-color'] = '#8d8170';
        p['text-halo-color'] = '#121110';
        p['text-halo-width'] = 1.2;
      }
      if (lay['icon-image']) p['icon-opacity'] = 0.35;
    } else if (l.type === 'raster') {
      lay.visibility = 'none';
    }
  }
  return style;
};

const pinEl = (id) => {
  const L = LOCATIONS[id];
  const el = document.createElement('div');
  el.className = 'pin';
  el.innerHTML = `<span class="pin__pulse"></span><span class="pin__pulse"></span>
    <span class="pin__dot"><b>30</b></span>
    <span class="pin__label">Siete 30 · ${L.branch}</span>`;
  return el;
};

export const initMap = async (container, { mobile, loc = 'cdmx' }) => {
  const res = await fetch(STYLE_URL);
  if (!res.ok) throw new Error('style');
  const style = recolor(await res.json());

  const zoom = mobile ? 15.2 : 15.8;
  const map = new maplibregl.Map({
    container,
    style,
    center: LOCATIONS[loc].coords,
    zoom,
    minZoom: 11,
    maxZoom: 18,
    attributionControl: { compact: true },
    scrollZoom: false,
    cooperativeGestures: mobile,
    dragRotate: false,
    pitchWithRotate: false,
  });
  map.touchZoomRotate.disableRotation();
  map.on('load', () => container.querySelector('.map__fallback')?.remove());

  const markers = {};
  for (const id of Object.keys(LOCATIONS)) {
    markers[id] = new maplibregl.Marker({ element: pinEl(id), anchor: 'center' }).setLngLat(LOCATIONS[id].coords).addTo(map);
  }

  // Cambio de sede: fundido del mapa, salto al otro punto y vuelta (sin volar 1,300 km)
  let t = 0;
  const show = (id) => {
    clearTimeout(t);
    container.classList.add('is-switching');
    t = setTimeout(() => {
      map.jumpTo({ center: LOCATIONS[id].coords, zoom });
      container.classList.remove('is-switching');
    }, 420);
  };

  return { map, show };
};
