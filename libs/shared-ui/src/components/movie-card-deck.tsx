import { Movie, UserFlagsDTO } from "../interfaces";
import { MovieCard, MovieCardLangResources } from "./movie-card";
import { SeriesStack } from "./series-stack";

export type MovieCardDeckItem =
  | { type: "movie"; movie: Movie }
  | { type: "series"; movies: Movie[] };

export interface MovieCardDeckProps {
  items: MovieCardDeckItem[];
  imageBaseUrl: string;
  getImageUrl?: (movie: Movie) => string;
  getSourceBadge?: (movie: Movie) => string | undefined;
  getPlexNameMatch?: (movie: Movie) => boolean;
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
  items,
  imageBaseUrl,
  getImageUrl,
  getSourceBadge,
  getPlexNameMatch,
  posterImageBaseUrl,
  getDetailsUrl,
  loadSeenDatesForMovie,
  loadUserFlagsForMovie,
  updateFlagsForMovie,
  setUserSeenDateForMovie,
  deleteUserSeenDateForMovie,
  movieCardLangResources,
}: MovieCardDeckProps) => {
  return (
    <div className="space-y-4">
      {items.map((item) => {
        if (item.type === "series") {
          return (
            <SeriesStack
              key={`series-${item.movies.map(({ id }) => id).join("-")}`}
              movies={item.movies}
              imageBaseUrl={imageBaseUrl}
              getImageUrl={getImageUrl}
              getSourceBadge={getSourceBadge}
              getPlexNameMatch={getPlexNameMatch}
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
        const { movie } = item;
        return (
          <MovieCard
            key={movie.id}
            movie={movie}
            sourceBadge={getSourceBadge?.(movie)}
            plexNameMatch={getPlexNameMatch?.(movie)}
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
