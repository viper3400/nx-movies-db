import { useState } from "react";
import { Movie, UserFlagsDTO } from "../interfaces";
import { MovieCard, MovieCardLangResources } from "./movie-card";

export interface SeriesStackProps {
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

export const SeriesStack = ({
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
}: SeriesStackProps) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const seasons = [...movies].sort((a, b) =>
    (a.subtitle ?? "").localeCompare(b.subtitle ?? "", undefined, { numeric: true }),
  );
  const firstSeason = seasons[0];

  const renderMovieCard = (movie: Movie) => (
    <MovieCard
      key={movie.id}
      movie={movie}
      imageUrl={getImageUrl?.(movie) ?? `${imageBaseUrl}/${movie.id}`}
      bodyBackgroundImageUrl={posterImageBaseUrl ? `${posterImageBaseUrl}/${movie.id}` : undefined}
      detailsUrl={getDetailsUrl?.(movie)}
      showDetailsButton
      showMarkAsSeenButtons
      loadSeenDatesForMovie={loadSeenDatesForMovie}
      loadUserFlagsForMovie={loadUserFlagsForMovie}
      updateFlagsForMovie={updateFlagsForMovie}
      setUserSeenDateForMovie={setUserSeenDateForMovie}
      deleteUserSeenDateForMovie={deleteUserSeenDateForMovie}
      langResources={movieCardLangResources}
    />
  );

  if (!firstSeason) return null;

  return (
    <section aria-label={`${firstSeason.title} seasons`} className="space-y-4">
      <div
        className="relative cursor-pointer"
        data-testid="series-stack"
        onClick={() => setIsExpanded((expanded) => !expanded)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            setIsExpanded((expanded) => !expanded);
          }
        }}
        role="button"
        tabIndex={0}
        aria-expanded={isExpanded}
        aria-label={`${firstSeason.title}, ${firstSeason.subtitle}. ${isExpanded ? "Collapse seasons" : "Reveal seasons"}`}
      >
        {seasons.slice(1, 3).map((season, index) => (
          <div
            key={season.id}
            aria-hidden="true"
            className="pointer-events-none absolute h-full w-[calc(100%-18px)] overflow-hidden rounded-xl border-2 border-sky-700 bg-sky-200 shadow-[0_10px_24px_rgba(0,0,0,0.4)] transition-all duration-500 ease-in-out dark:border-sky-300 dark:bg-slate-700 dark:shadow-[0_10px_24px_rgba(0,0,0,0.8)]"
            style={{
              top: `${(index + 1) * 9 + (isExpanded ? 14 : 0)}px`,
              left: `${(index + 1) * 9 + (isExpanded ? 10 : 0)}px`,
              zIndex: 2 - index,
              opacity: isExpanded ? 0 : 1,
              transitionDelay: `${index * 60}ms`,
            }}
          >
            <div className="absolute inset-0 bg-background" />
          </div>
        ))}
        <div className={`relative z-10 transition-[width] duration-300 ${isExpanded ? "w-full" : "w-[calc(100%-18px)]"}`}>
          {renderMovieCard(firstSeason)}
        </div>
      </div>
      {seasons.length > 1 && (
        <div
          className="grid transition-[grid-template-rows] duration-300 ease-in-out"
          style={{ gridTemplateRows: isExpanded ? "1fr" : "0fr" }}
          aria-hidden={!isExpanded}
          inert={!isExpanded}
        >
          <div className="min-h-0 overflow-hidden">
            <div className={`space-y-4 pt-4 transition-opacity duration-300 ${isExpanded ? "opacity-100" : "opacity-0"}`} data-testid="series-stack-seasons">
              {seasons.slice(1).map(renderMovieCard)}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
