import { Movie, UserFlagsDTO } from "../interfaces";
import { MovieCard, MovieCardLangResources } from "./movie-card";
import { SeriesStack } from "./series-stack";

export interface MovieCardDeckProps {
  movies: Movie[];
  imageBaseUrl: string;
  getImageUrl?: (movie: Movie) => string;
  posterImageBaseUrl?: string;
  getDetailsUrl?: (movie: Movie) => string | undefined;
  loadSeenDatesForMovie: (movieId: string) => Promise<string[]>;
  loadUserFlagsForMovie: (movieId: string) => Promise<UserFlagsDTO>;
  updateFlagsForMovie: (flags: UserFlagsDTO) => Promise<void>;
  setUserSeenDateForMovie: (movieId: string, date: Date) => Promise<void>;
  deleteUserSeenDateForMovie: (movieId: string, date: Date) => Promise<void>;
  movieCardLangResources: MovieCardLangResources;
}

export const MovieCardDeck = ({
  movies,
  imageBaseUrl,
  getImageUrl,
  posterImageBaseUrl,
  getDetailsUrl,
  loadSeenDatesForMovie,
  loadUserFlagsForMovie,
  updateFlagsForMovie,
  setUserSeenDateForMovie,
  deleteUserSeenDateForMovie,
  movieCardLangResources,
}: MovieCardDeckProps) => {
  const seasonPattern = /(?:season|staffel)\s*\d+/i;
  const groups = new Map<string, Movie[]>();
  for (const movie of movies) {
    if (!movie.istv || !movie.subtitle || !seasonPattern.test(movie.subtitle)) continue;
    const key = movie.title.trim().toLocaleLowerCase();
    groups.set(key, [...(groups.get(key) ?? []), movie]);
  }
  const renderedGroups = new Set<string>();

  return (
    <div className="space-y-4">
      {movies.map((movie) => {
        const groupKey = movie.title.trim().toLocaleLowerCase();
        const group = groups.get(groupKey);
        if (group && group.length > 1) {
          if (renderedGroups.has(groupKey)) return null;
          renderedGroups.add(groupKey);
          return (
            <SeriesStack
              key={`series-${groupKey}`}
              movies={group}
              imageBaseUrl={imageBaseUrl}
              getImageUrl={getImageUrl}
              posterImageBaseUrl={posterImageBaseUrl}
              getDetailsUrl={getDetailsUrl}
              loadSeenDatesForMovie={loadSeenDatesForMovie}
              loadUserFlagsForMovie={loadUserFlagsForMovie}
              updateFlagsForMovie={updateFlagsForMovie}
              setUserSeenDateForMovie={setUserSeenDateForMovie}
              deleteUserSeenDateForMovie={deleteUserSeenDateForMovie}
              movieCardLangResources={movieCardLangResources}
            />
          );
        }
        return (
          <MovieCard
            key={movie.id}
            movie={movie}
            bodyBackgroundImageUrl={posterImageBaseUrl ? `${posterImageBaseUrl}/${movie.id}` : undefined}
            loadUserFlagsForMovie={loadUserFlagsForMovie}
            imageUrl={getImageUrl?.(movie) ?? `${imageBaseUrl}/${movie.id}`}
            detailsUrl={getDetailsUrl?.(movie)}
            showDetailsButton
            showMarkAsSeenButtons
            loadSeenDatesForMovie={loadSeenDatesForMovie}
            updateFlagsForMovie={updateFlagsForMovie}
            setUserSeenDateForMovie={setUserSeenDateForMovie}
            deleteUserSeenDateForMovie={deleteUserSeenDateForMovie}
            langResources={movieCardLangResources}
          />
        );
      })}
    </div>
  );
};
