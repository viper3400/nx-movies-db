import { useEffect, useRef, useState } from "react";
import { Movie, UserFlagsDTO } from "../interfaces";
import { MovieCard, MovieCardLangResources } from "./movie-card";

export interface SeriesStackProps {
  movies: Movie[];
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

export const SeriesStack = ({
  movies,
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
}: SeriesStackProps) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const stackToggleRef = useRef<HTMLButtonElement>(null);
  const restoreStackToggleFocus = useRef(false);
  const seasons = [...movies].sort((a, b) =>
    (a.subtitle ?? "").localeCompare(b.subtitle ?? "", undefined, { numeric: true }),
  );
  const firstSeason = seasons[0];

  useEffect(() => {
    if (!isExpanded && restoreStackToggleFocus.current) {
      stackToggleRef.current?.focus();
      restoreStackToggleFocus.current = false;
    }
  }, [isExpanded]);

  const toggleStack = () => {
    if (isExpanded) {
      restoreStackToggleFocus.current = true;
      setIsExpanded(false);
      return;
    }
    setIsExpanded(true);
  };

  const renderMovieCard = (movie: Movie, seasonPosition: number) => (
    <MovieCard
      key={movie.id}
      movie={movie}
      sourceBadge={getSourceBadge?.(movie)}
      plexNameMatch={getPlexNameMatch?.(movie)}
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
      seriesStackControl={{
        seasonPosition,
        seasonCount: seasons.length,
        isExpanded,
        onToggle: toggleStack,
        buttonRef: seasonPosition === 1 ? stackToggleRef : undefined,
      }}
    />
  );

  if (!firstSeason) return null;

  return (
    <section aria-label={`${firstSeason.title} seasons`} className="space-y-4">
      <div
        className="relative"
        data-testid="series-stack"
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
          {renderMovieCard(firstSeason, 1)}
        </div>
      </div>
      {seasons.length > 1 && (
        <div
          className="overflow-hidden transition-[max-height] duration-300 ease-in-out"
          style={{ maxHeight: isExpanded ? `${(seasons.length - 1) * 1000}px` : "0px" }}
        >
          <div
            className={`space-y-4 pt-4 transition-opacity duration-300 ${isExpanded ? "opacity-100" : "opacity-0"}`}
            data-testid="series-stack-seasons"
            aria-hidden={!isExpanded}
            inert={!isExpanded}
          >
            {seasons.slice(1).map((season, index) => (
              <div
                key={season.id}
                className="transition-all duration-500 ease-in-out"
                style={{
                  width: isExpanded ? "100%" : "calc(100% - 18px)",
                  transform: isExpanded ? "translate(0, 0)" : `translate(${(index + 1) * 9}px, ${(index + 1) * 9}px)`,
                  transitionDelay: `${index * 60}ms`,
                }}
              >
                {renderMovieCard(season, index + 2)}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
