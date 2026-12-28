/** Portada incluida para cada plataforma. Solo se usa en productos nuevos que aún no tienen foto propia. */
const portadas: [RegExp, string][] = [
  [/chat\s*gpt/i, "/media/pro-chatgpt.webp"],
  [/gemini/i, "/media/pro-gemini.webp"],
  [/capcut/i, "/media/pro-capcut.webp"],
  [/canva/i, "/media/pro-canva.webp"],
  [/duolingo/i, "/media/pro-duolingo.webp"],
  [/office|microsoft/i, "/media/pro-office.webp"],
  [/spotify/i, "/media/pro-spotify.webp"],
  [/directv/i, "/media/pro-directv.webp"],
  [/win\s*sports/i, "/media/pro-winsports.webp"],
  [/claro/i, "/media/pro-claro.webp"],
  [/youtube/i, "/media/cover2-youtube.webp"],
  [/netflix/i, "/media/catalog-poster-2.webp"],
  [/disney/i, "/media/catalog-poster-10.webp"],
  [/prime/i, "/media/cover2-prime.webp"],
  [/apple/i, "/media/cover2-appletv.webp"],
  [/paramount/i, "/media/pro-paramount.webp"],
  [/crunchy/i, "/media/catalog-poster-21.webp"],
  [/\b(hbo|max)\b/i, "/media/catalog-poster-13.webp"],
  [/\bvix\b/i, "/media/cover2-vix.webp"],
  [/xbox/i, "/media/catalog-poster-44.webp"],
];

export const PORTADA_NUEVA = "/media/portada-respaldo.jpg";

/** Un producto recién creado toma la portada de su plataforma apenas le escribes el nombre. */
export function portadaPara(nombre: string, imagen: string): string {
  const incluida = !imagen || imagen === PORTADA_NUEVA || portadas.some(([, url]) => url === imagen);
  if (!incluida) return imagen;
  return portadas.find(([patron]) => patron.test(nombre))?.[1] ?? PORTADA_NUEVA;
}
