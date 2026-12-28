export type RecommendableProduct = {
  id: string;
  name: string;
  price: number;
  period: string;
  image: string;
  categories: string[];
  visible?: boolean | undefined;
  stock?: string | undefined;
};

export function availableRecommendationProducts<T extends RecommendableProduct>(products: T[]) {
  return products.filter((product) => product.visible !== false && product.stock !== "agotado" && product.price > 0);
}

const limpiar = (texto: string) => texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const marcas: [RegExp, RegExp, string][] = [
  [/netflix/, /netflix/i, "Netflix"], [/disney/, /disney/i, "Disney+"], [/prime|amazon/, /prime/i, "Prime Video"],
  [/apple/, /apple/i, "Apple TV+"], [/\b(hbo|max)\b/, /\b(hbo|max)\b/i, "Max"], [/youtube/, /youtube/i, "YouTube Premium"],
  [/crunchy/, /crunchy/i, "Crunchyroll"], [/paramount/, /paramount/i, "Paramount+"], [/\bvix\b/, /\bvix\b/i, "ViX"],
  [/spotify/, /spotify/i, "Spotify"], [/canva/, /canva/i, "Canva Pro"], [/capcut/, /capcut/i, "CapCut Pro"],
  [/office|microsoft|\bword\b|\bexcel\b/, /office|microsoft/i, "Microsoft Office"], [/duolingo/, /duolingo/i, "Duolingo"],
  [/chat ?gpt/, /chat\s*gpt/i, "ChatGPT"], [/gemini/, /gemini/i, "Gemini"], [/xbox|game ?pass/, /xbox/i, "Xbox Game Pass"],
  [/directv|dgo/, /directv/i, "DIRECTV"], [/\bwin\b/, /win/i, "Win Sports"], [/claro/, /claro/i, "Claro video"],
];

type Tema = { palabras: RegExp; sirve: (product: RecommendableProduct) => boolean; motivo: string };
const deCategoria = (...valores: string[]) => (product: RecommendableProduct) => product.categories.some((item) => valores.includes(item));
const deMarca = (patron: RegExp) => (product: RecommendableProduct) => patron.test(product.name);

const temas: Tema[] = [
  { palabras: /futbol|deport|partido|\bliga\b|espn|champions|seleccion|mundial/, sirve: (p) => deCategoria("deportes")(p) || /espn/i.test(p.name), motivo: "Trae deportes en vivo" },
  { palabras: /anime|manga|otaku/, sirve: deMarca(/crunchy/i), motivo: "Es la plataforma de anime" },
  { palabras: /music|cancion|playlist|podcast/, sirve: deCategoria("musica"), motivo: "Es para escuchar música sin anuncios" },
  { palabras: /nino|hijo|famili|infantil|pixar|marvel|star wars/, sirve: deMarca(/disney/i), motivo: "Tiene contenido para toda la familia" },
  { palabras: /novela|latino/, sirve: deMarca(/\bvix\b/i), motivo: "Reúne contenido latino y novelas" },
  { palabras: /videojuego|\bjuego|jugar|gamer|consola/, sirve: deCategoria("gaming"), motivo: "Es para jugar en consola y computador" },
  { palabras: /idioma|ingles|frances|portugues/, sirve: deMarca(/duolingo/i), motivo: "Es para aprender idiomas" },
  { palabras: /inteligencia artificial|\bia\b/, sirve: deCategoria("ia"), motivo: "Es una herramienta de inteligencia artificial" },
  { palabras: /diseno|disenar|logo|publicidad|redes/, sirve: deMarca(/canva/i), motivo: "Sirve para diseñar piezas y publicaciones" },
  { palabras: /editar video|edicion|tiktok|reels/, sirve: deMarca(/capcut/i), motivo: "Sirve para editar videos" },
  { palabras: /estudi|trabaj|oficina|productiv|universidad|colegio|tarea/, sirve: deCategoria("productividad", "educacion"), motivo: "Ayuda con estudio y trabajo" },
  { palabras: /combo|ahorr|paquete|varias|juntas/, sirve: deCategoria("combos"), motivo: "Reúne varias plataformas en un solo pago" },
  { palabras: /pelicula|serie|cine|estreno|\bver\b/, sirve: (p) => deCategoria("streaming")(p) && /netflix|disney|prime|hbo|\bmax\b/i.test(p.name), motivo: "Tiene películas y series" },
];

function presupuesto(texto: string): number | null {
  const mil = /(\d{1,3})\s*mil\b/.exec(texto);
  if (mil) return Number(mil[1]) * 1000;
  const cifra = /(\d{1,3}(?:[.,]\d{3})+|\d{4,6})/.exec(texto);
  return cifra ? Number(cifra[1]?.replace(/[.,]/g, "")) : null;
}

/** Elige un plan publicado según lo que escribe el cliente. Nunca inventa productos ni precios. */
export function recommendPlan<T extends RecommendableProduct>(need: string, products: T[]): { product: T; reason: string } | null {
  const texto = limpiar(need);
  const tope = presupuesto(texto);
  const pedidas = marcas.filter(([buscada]) => buscada.test(texto));
  const candidatos = availableRecommendationProducts(products)
    .filter((product) => tope === null || product.price <= tope)
    .map((product) => {
      const suyas = pedidas.filter(([, enNombre]) => enNombre.test(product.name));
      const tema = temas.filter((item) => item.palabras.test(texto) && item.sirve(product));
      return { product, suyas, tema, puntos: suyas.length * 10 + tema.length * 3 };
    })
    .filter((item) => item.puntos > 0 || (tope !== null && !pedidas.length))
    .sort((a, b) => b.puntos - a.puntos || a.product.price - b.product.price);
  const mejor = candidatos[0];
  if (!mejor) return null;
  const partes = [
    mejor.suyas.length ? `Incluye ${mejor.suyas.map(([, , nombre]) => nombre).join(" y ")}, como pediste` : mejor.tema[0]?.motivo ?? "Entra en tu presupuesto",
    tope !== null && mejor.puntos > 0 ? "y entra en tu presupuesto" : "y es la opción más económica que cumple",
  ];
  return { product: mejor.product, reason: `${partes.join(" ")}.` };
}
