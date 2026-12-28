/**
 * Fondos de cine que rotan en la portada.
 * Para un estreno, agrega la imagen a sitio/media y, si quieres, las fechas "from" y "until".
 */
export type CinemaBackground = {
  id: string;
  url: string;
  mobileUrl: string;
  label: string;
  from?: string;
  until?: string;
};

const escena = (archivo: string, label: string): CinemaBackground => ({
  id: archivo,
  url: `/media/cinema-4k-${archivo}.webp`,
  mobileUrl: `/media/cinema-mobile-${archivo}.webp`,
  label,
});

export const cinemaBackgrounds: CinemaBackground[] = [
  escena("theater", "Sala de cine premium"),
  escena("premiere-action", "Estreno de acción"),
  escena("streaming-screens", "Lo nuevo en streaming"),
  escena("red-carpet", "Noche de premiere"),
  escena("coastal-racing", "Acción en la costa"),
  escena("space-odyssey", "Viaje espacial"),
  escena("jungle-adventure", "Aventura en la selva"),
  escena("midnight-mystery", "Misterio de medianoche"),
  escena("concert-stage", "Noche de concierto"),
  escena("stadium-night", "Final bajo la lluvia"),
  escena("dragon-peaks", "Fantasía en las montañas"),
  escena("desert-western", "Atardecer del oeste"),
];

export const ROTATION_MS = 9000;

export function cinemaSrcSet(scene: CinemaBackground): string {
  return `${scene.mobileUrl} 1280w, ${scene.url} 3840w`;
}

export function dailyBackgroundIndex(date: Date, count: number): number {
  if (count <= 0) return 0;
  const dayNumber = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
  return ((dayNumber % count) + count) % count;
}

const day = (date: Date) => date.toISOString().slice(0, 10);

/** Los estrenos con fecha vigente van primero. */
export function activeBackgrounds(list: CinemaBackground[], now: Date = new Date()): CinemaBackground[] {
  const today = day(now);
  const live = list.filter((item) => (!item.from || item.from <= today) && (!item.until || item.until >= today));
  const dated = live.filter((item) => item.from || item.until);
  const evergreen = live.filter((item) => !item.from && !item.until);
  const result = [...dated, ...evergreen];
  return result.length ? result : list.slice(0, 1);
}

/** Cada día empieza en una escena distinta y todas salen una vez antes de repetir. */
export function dailyBackgroundQueue(list: CinemaBackground[], now: Date = new Date()): CinemaBackground[] {
  const active = activeBackgrounds(list, now);
  const start = dailyBackgroundIndex(now, active.length);
  return [...active.slice(start), ...active.slice(0, start)];
}
