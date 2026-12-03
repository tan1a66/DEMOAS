// ─────────────────────────────────────────────────────────────────────────────
//  MATCH CUT · la casa vista desde arriba (aerial.jpg)
//
//  Ábrelo con ?debug (p. ej. https://…/?debug), alinea la maqueta 3D con la foto
//  aerial.jpg en el panel y pulsa "Copiar valores": pega aquí el bloque completo,
//  sustituyendo este objeto.
//
//  camera.position  posición de la cámara (dron) en el momento del corte
//  camera.rotation  grados [inclinación X, giro Y, alabeo Z], orden 'YXZ'
//  camera.fov       FOV vertical de la FOTO COMPLETA (no de la pantalla): así el
//                   encuadre coincide igual en iPhone y en escritorio
//  photo.focus      punto de la foto que queda centrado cuando hay que recortarla
//  photo.minVisible fracción mínima de la foto que se ve siempre (ancho, alto):
//                   si la pantalla es más estrecha/ancha, alrededor sigue la maqueta 3D
//  photo.screen     dónde cae el centro de la foto cuando es más pequeña que la pantalla
//  house.*          la maqueta está construida sobre la planta medida en la foto aérea;
//                   aquí solo hay ajustes finos (desplazamiento/giro/escala) por pieza
//  house.roof       la concha de la playa termina aquí, convertida en el tejado
//  shell.*          la concha en la playa (intro)
//  sky.*            colores del cielo 3D, para acercarlos a los de la foto
// ─────────────────────────────────────────────────────────────────────────────

export const MATCH_CUT = {
  camera: {
    position: [3.1, 13.03, -8.06],
    rotation: [-64, 180, 0],
    fov: 58,
  },
  photo: {
    file: 'aerial.jpg',
    focus: [0.5, 0.5],
    minVisible: [0.86, 0.92],
    screen: [0.5, 0.46],
  },
  house: {
    position: [0, 0, 0],
    rotationY: 180,
    scale: 1,
    // la concha de la playa termina aquí: es el tejado de la casa principal
    roof: { position: [-1.25, 2.86, 0.72], rotationY: 150, scale: 2.4 },
    // ajustes finos de cada pieza (desplazamiento sobre la planta medida en la foto)
    terrace: { position: [0, 0, 0], rotationY: 0, scale: 1 },
    main: { position: [0, 0, 0], rotationY: 0, scale: 1 },
    caracolito: { position: [0, 0, 0], rotationY: 0, scale: 1 },
    porch: { position: [0, 0, 0], rotationY: 0, scale: 1 },
    turban: { position: [0, 0, 0], rotationY: 0, scale: 1 },
    walls: { position: [0, 0, 0], rotationY: 0, scale: 1 },
    pool: { position: [0, 0, 0], rotationY: 0, scale: 1 },
    pergola: { position: [0, 0, 0], rotationY: 0, scale: 1 },
    jacuzzi: { position: [0, 0, 0], rotationY: 0, scale: 1 },
    umbrellas: { position: [0, 0, 0], rotationY: 0, scale: 1 },
    furniture: { position: [0, 0, 0], rotationY: 0, scale: 1 },
  },
  shell: {
    scale: 1,
    rotation: [0, 75, 0],
    position: [0, 0, 0],
  },
  sky: {
    zenith: '#4F86BD',
    horizon: '#C9DFE3',
  },
};
