// I lavori di Enekén per la parete delle opere (foto dal materiale ricevuto). Ogni quadro sulla parete è un
// progetto; toccandolo si apre la sua galleria. URL statici: così il pacchetto include solo queste foto.
// I nomi vengono dai file ricevuti; luoghi e testi definitivi li manda Alessia.
export const OBRAS = [
  {
    name: 'Casa Skoura',
    photos: [
      new URL('../assets/fotos/skoura_patio_frontal.jpg', import.meta.url).href,
      new URL('../assets/fotos/skoura_fosa_cenital.jpg', import.meta.url).href,
      new URL('../assets/fotos/skoura_sala_piedra.jpg', import.meta.url).href,
      new URL('../assets/fotos/skoura_oculos.jpg', import.meta.url).href,
      new URL('../assets/fotos/skoura_ingreso.jpg', import.meta.url).href,
      new URL('../assets/fotos/skoura_comedor.jpg', import.meta.url).href,
      new URL('../assets/fotos/skoura_capanna.jpg', import.meta.url).href,
      new URL('../assets/fotos/skoura_fosa_lateral.jpg', import.meta.url).href,
      new URL('../assets/fotos/skoura_sofa_detalle.jpg', import.meta.url).href,
    ],
  },
  {
    name: 'ODA Casa Rosa',
    photos: [
      new URL('../assets/fotos/oda_rosa_puerta_ojiva.jpg', import.meta.url).href,
      new URL('../assets/fotos/oda_rosa_arcos.jpg', import.meta.url).href,
      new URL('../assets/fotos/oda_rosa_canal.jpg', import.meta.url).href,
      new URL('../assets/fotos/oda_rosa_columnas.jpg', import.meta.url).href,
      new URL('../assets/fotos/oda_rosa_escalera.jpg', import.meta.url).href,
      new URL('../assets/fotos/oda_rosa_noche.jpg', import.meta.url).href,
      new URL('../assets/fotos/oda_rosa_ruina.jpg', import.meta.url).href,
    ],
  },
  {
    name: 'ODA Chamaca',
    photos: [
      new URL('../assets/fotos/oda_chamaca_patio.jpg', import.meta.url).href,
      new URL('../assets/fotos/oda_chamaca_escalera_roja.jpg', import.meta.url).href,
      new URL('../assets/fotos/oda_chamaca_ojo.jpg', import.meta.url).href,
      new URL('../assets/fotos/oda_chamaca_caracol.jpg', import.meta.url).href,
      new URL('../assets/fotos/oda_chamaca_terraza.jpg', import.meta.url).href,
    ],
  },
  {
    name: 'ODA Piedra',
    photos: [
      new URL('../assets/fotos/oda_piedra_alberca.jpg', import.meta.url).href,
      new URL('../assets/fotos/oda_piedra_camastros.jpg', import.meta.url).href,
    ],
  },
  {
    name: 'ODA Esther',
    photos: [new URL('../assets/fotos/oda_esther_arbol.jpg', import.meta.url).href],
  },
  {
    name: 'Interiores',
    photos: [
      new URL('../assets/fotos/interior_comedor.jpg', import.meta.url).href,
      new URL('../assets/fotos/interior_cocina.jpg', import.meta.url).href,
      new URL('../assets/fotos/interior_espejo.jpg', import.meta.url).href,
      new URL('../assets/fotos/interior_lampara.jpg', import.meta.url).href,
      new URL('../assets/fotos/fachada_colonial.jpg', import.meta.url).href,
    ],
  },
  {
    name: 'Detalles',
    photos: [
      new URL('../assets/fotos/detalle_ojo_muro.jpg', import.meta.url).href,
      new URL('../assets/fotos/detalle_circulos.jpg', import.meta.url).href,
      new URL('../assets/fotos/detalle_escalera_muro.jpg', import.meta.url).href,
      new URL('../assets/fotos/detalle_sombra_escalera.jpg', import.meta.url).href,
      new URL('../assets/fotos/detalle_totem_escalera.jpg', import.meta.url).href,
    ],
  },
  {
    name: 'En proceso',
    photos: [
      new URL('../assets/fotos/render_tostada_lobby.jpg', import.meta.url).href,
      new URL('../assets/fotos/render_tostada_suite.jpg', import.meta.url).href,
      new URL('../assets/fotos/render_resort.jpg', import.meta.url).href,
      new URL('../assets/fotos/render_oaxaca_planta.jpg', import.meta.url).href,
      new URL('../assets/fotos/render_patio.jpg', import.meta.url).href,
    ],
  },
  {
    name: 'Taller',
    photos: [
      new URL('../assets/fotos/taller_maqueta_roja.jpg', import.meta.url).href,
      new URL('../assets/fotos/taller_maqueta_blanca.jpg', import.meta.url).href,
      new URL('../assets/fotos/taller_maqueta_roja_2.jpg', import.meta.url).href,
      new URL('../assets/fotos/taller_axonometria.jpg', import.meta.url).href,
      new URL('../assets/fotos/taller_estructura.jpg', import.meta.url).href,
      new URL('../assets/fotos/taller_obra_alberca.jpg', import.meta.url).href,
      new URL('../assets/fotos/taller_obra_interior.jpg', import.meta.url).href,
    ],
  },
];

export const MIGUEL_PHOTO = new URL('../assets/fotos/miguel_tapia.jpg', import.meta.url).href;
