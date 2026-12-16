import type { Movie, MovieCardDeckItem } from "@nx-movies-db/shared-ui";

const SEASON_SUBTITLE_PATTERN = /\b(?:season|staffel)\s*(\d+)\b/i;

/**
 * Converts collection search results into display items, grouping matching TV
 * season records while preserving the position of the first season in results.
 */
export const groupTvSeasons = (movies: Movie[], enabled = true): MovieCardDeckItem[] => {
  if (!enabled) return movies.map((movie) => ({ type: "movie", movie }));

  const candidates = new Map<string, Movie[]>();
  const keyForTitle = (title: string) => title.trim().toLocaleLowerCase();

  for (const movie of movies) {
    if (!movie.istv || !SEASON_SUBTITLE_PATTERN.test(movie.subtitle ?? "")) continue;
    const key = keyForTitle(movie.title);
    candidates.set(key, [...(candidates.get(key) ?? []), movie]);
  }

  const groupsByTitle = new Map(
    [...candidates].filter(([, seasons]) => seasons.length > 1),
  );
  const emittedTitles = new Set<string>();

  return movies.flatMap((movie): MovieCardDeckItem[] => {
    const key = keyForTitle(movie.title);
    const seasons = groupsByTitle.get(key);
    if (!seasons) return [{ type: "movie", movie }];
    if (emittedTitles.has(key)) return [];
    emittedTitles.add(key);
    return [{ type: "series", movies: seasons }];
  });
};
