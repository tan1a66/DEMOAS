// Menú de Malandrino Napoletano: contenidos copiados del menú impreso.
// `id` es también el nombre de los archivos en /assets:
//   menu-<id>.jpg       foto real del producto
//   personaje-<id>.png  ilustración del personaje (fondo transparente)
// `nombre` es el texto que va en el mensaje de WhatsApp.

export const CATEGORIES = [
  {
    id: 'malandrinos',
    tab: 'Malandrinos',
    title: 'Malandrinos',
    note: 'Un malandrino es perfecto para compartir, pesa aprox. 700gr',
  },
  {
    id: 'dulces',
    tab: 'Delicias Dulces',
    title: 'Delicias Dulces',
    note: '',
  },
];

export const MENU = [
  {
    id: 'don-malandrino',
    cat: 'malandrinos',
    nombre: 'Don Malandrino',
    ingredientes:
      'Panceta de cerdo artesanal, espinaca fresca, crema, mozzarella, parmesano y aceite de oliva extra virgen.',
    precio: 260,
  },
  {
    id: 'la-familia',
    cat: 'malandrinos',
    nombre: 'La Familia',
    ingredientes:
      'Jamón arrostizado, hongo portobello, tomatillos, parmesano, mozzarella, aceite extra virgen, crema.',
    precio: 270,
  },
  {
    id: 'don-vito',
    cat: 'malandrinos',
    nombre: 'Don Vito',
    vegetariano: true,
    ingredientes:
      'Jitomate, parmesano, ricotta al pesto de albahaca, mozzarella, pimienta negra, aceite extra virgen.',
    precio: 240,
  },
  {
    id: 'al-capone',
    cat: 'malandrinos',
    nombre: 'Al Capone',
    especialidad: true,
    ingredientes:
      'Mortadela al pistache, pistache a granel, ricotta, burrata, mozzarella, albahaca, aceite extra virgen.',
    precio: 340,
  },
  {
    id: 'il-padrino',
    cat: 'malandrinos',
    nombre: 'Il Padrino',
    especialidad: true,
    ingredientes:
      'Salchicha artesanal, alcaparra, aceituna negra, trío de quesos ahumados, morrón colorado, parmesano, aceite extra virgen.',
    precio: 280,
  },
  {
    id: 'el-rey-de-napoli',
    cat: 'malandrinos',
    nombre: 'El Rey de Nápoli',
    especialidad: true,
    ingredientes:
      'Jamón serrano, ensalada de tomatillos, arúgula, burrata, crema de albahaca, mozzarella, aceite extra virgen, reducción balsámica.',
    precio: 340,
  },
  {
    id: 'corleone',
    cat: 'malandrinos',
    nombre: 'Corleone',
    ingredientes:
      'Panceta artesanal especiada, brócoli al parmigiano, mozzarella, ricotta, pimienta negra, crema, aceite extra virgen.',
    precio: 260,
  },
  {
    id: 'al-pacino',
    cat: 'malandrinos',
    nombre: 'Al Pacino',
    ingredientes:
      'Dogo estilo italiano con salchicha de res, mozzarella, cebolla caramelizada, crema y jalapeño.',
    precio: 145,
  },
  {
    id: 'pizza-burger',
    cat: 'malandrinos',
    nombre: 'Pizza Burger',
    ingredientes:
      'Carne de hamburguesa de res, tocino, mozarella, cebolla caramelizada y jalapeño.',
    nota: '530gr de pura felicidad.',
    precio: 260,
  },
  {
    id: 'dona-denise',
    cat: 'dulces',
    nombre: 'Doña Denise',
    ingredientes: 'Nutella, fresa, coco, crema batida.',
    precio: 170,
  },
  {
    id: 'el-secreto',
    cat: 'dulces',
    nombre: 'El Secreto',
    ingredientes: 'Nutella, coco horneado, Kinder Bueno.',
    precio: 190,
  },
  {
    id: 'bonny-e-clide',
    cat: 'dulces',
    nombre: 'Bonny e Clide',
    ingredientes: 'Nutella, chocolate blanco, marshmallows.',
    precio: 180,
  },
  {
    id: 'la-patrona',
    cat: 'dulces',
    nombre: 'La Patrona',
    ingredientes: 'Cajeta, banana, coco, mazapán.',
    precio: 150,
  },
];
