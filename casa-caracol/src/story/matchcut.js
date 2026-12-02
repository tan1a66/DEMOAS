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
//  house.*          posición/giro/escala de cada pieza de la maqueta (coordenadas de la
//                   casa: la fachada mira a +z, hacia la piscina y el mar)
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
    roof: { position: [-0.8, 1.6, 0], rotationY: 150, scale: 2.4 },
    main: { position: [-0.8, 0, 0], rotationY: 0, scale: 1 },
    caracolito: { position: [-6.0, 0, 0.7], rotationY: 0, scale: 1 },
    porch: { position: [-3.4, 0, 0.8], rotationY: 0, scale: 1 },
    turban: { position: [-1.95, 0, -3.6], rotationY: 0, scale: 1 },
    walls: { position: [0, 0, 0], rotationY: 0, scale: 1 },
    pool: { position: [-3.9, 0, 5.1], rotationY: -8, scale: 1 },
    pergola: { position: [0.9, 0, 4.9], rotationY: 0, scale: 1 },
    jacuzzi: { position: [1.5, 0, 7.4], rotationY: 0, scale: 1 },
    umbrellas: { position: [-3.5, 0, 6.9], rotationY: 0, scale: 0.85 },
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
