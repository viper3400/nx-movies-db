"use client";

import { useRef } from "react";
import { MovieCard, MovieCardDeck, ResultsStatusIndicator, SearchForm } from "@nx-movies-db/shared-ui";
import { MoviesDbSession } from "../interfaces";
import PageEndObserver from "./page-end-observer";
import { groupTvSeasons } from "./group-tv-seasons";
import { hasObviousPlexMatch, hasSameMovieTitle, hasSameTmdbId } from "../lib/plex-matching";
import { useTranslation } from "react-i18next";
import {
  useAppBasePath,
  useAvailableMediaAndGenres,
  useMovieSearch,
  useSeenDates,
  useUserFlags,
} from "../hooks";

interface MovieComponentProperties {
  session: MoviesDbSession;
  plexConfigured: boolean;
}

export const MovieComponent = ({ session, plexConfigured }: MovieComponentProperties) => {
  const resultsContainerRef = useRef<HTMLDivElement | null>(null);
  const { availableMediaTypes, availableGenres } = useAvailableMediaAndGenres();
  const { appBasePath, imageBaseUrl, posterImageBaseUrl } = useAppBasePath();
  const { loadUserFlagsForMovie, updateUserFlagsForMovie } = useUserFlags(session.userName);
  const { loadSeenDatesForMovie, setUserSeenDateForMovie, deleteUserSeenDateForMovie } = useSeenDates(session.userName);
  const {
    searchText,
    setSearchText,
    invalidSearch,
    validateSearch,
    clearSearchResult,
    totalMoviesCount,
    suggestions,
    suggestionsLoading,
    autocompleteEnabled,
    setAutocompleteEnabled,
    filters,
    setFilters,
    preferencesLoaded,
    handleSearchSubmit,
    handleSuggestionSelect,
    handleRandomSearchRequest,
    handleExport,
    exporting,
    exportFailed,
    hasSearchResults,
    loading,
    searchResult,
    plexResults,
    plexConfigured: plexSearchConfigured,
    plexSearchFailed,
    isDefaultFilter,
    handleNextPageTrigger,
  } = useMovieSearch({ session, availableMediaTypes, availableGenres, plexAvailable: plexConfigured });

  const { t } = useTranslation();
  const genreFilteredPlexResults = filters.filterForGenres.length
    ? plexResults.filter((plexMovie) =>
      (plexMovie.genreIds ?? []).some((genreId) => filters.filterForGenres.includes(String(genreId))),
    )
    : plexResults;
  const unmatchedPlexResults = genreFilteredPlexResults.filter(
    (plexMovie) => !searchResult?.some((movie) =>
      hasObviousPlexMatch(movie, plexMovie) ||
      hasSameTmdbId(movie, plexMovie) ||
      hasSameMovieTitle(movie, plexMovie),
    ),
  );
  const collectionItems = searchResult ? groupTvSeasons(searchResult, filters.stackTvSeasons) : [];
  const displayItems = [
    ...collectionItems.map((item) => {
      const title = item.type === "movie" ? item.movie.title : item.movies[0]?.title ?? "";
      const key = item.type === "movie" ? `movie-${item.movie.id}` : `series-${item.movies.map(({ id }) => id).join("-")}`;
      return { type: "collection" as const, key, title, item };
    }),
    ...unmatchedPlexResults.map((result) => ({
      type: "plex" as const,
      key: `plex-${result.id}`,
      title: result.title,
      result,
    })),
  ].sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: "base" }));
  const movieCardLangResources = {
    seenTodayLabel: t("movie_card.seen_today"),
    chooseDateLabel: t("movie_card.choose_date"),
    deletedEntryLabel: t("movie_card.deleted_entry"),
    editLabel: t("movie_card.edit_label"),
  };

  return (
    <div className="flex h-full min-h-0 flex-col" data-user-preferences-loaded={preferencesLoaded ? "true" : "false"}>
      <div className="-mx-2 sticky z-40 shrink-0 bg-background/95 px-2 pt-2 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="mx-2 border-b border-default">
          <SearchForm
            searchText={searchText}
            setSearchText={setSearchText}
            invalidSearch={invalidSearch}
            validateSearch={validateSearch}
            clearSearchResult={clearSearchResult}
            totalMoviesCount={totalMoviesCount}
            filters={filters}
            setFilters={setFilters}
            handleSearchSubmit={handleSearchSubmit}
            handleRandomSearchRequest={handleRandomSearchRequest}
            isDefaultFilter={isDefaultFilter}
            langResources={{
              placeholderLabel: t("search.placeholder"),
              searchLabel: t("search.search"),
              resultCountLabel: t("search.result_count"),
              suggestionsLoadingLabel: t("search.suggestionsLoadingLabel"),
              suggestionsEmptyLabel: t("search.suggestionsEmptyLabel"),
              suggestionMetadataLabel: t("search.suggestionMetadataLabel"),
              plexSuggestionSourceLabel: t("search.plexSuggestionSourceLabel"),
              plexSuggestionNameOnlyLabel: t("search.plexSuggestionNameOnlyLabel"),
              enableAutocompleteLabel: t("search.enableAutocompleteLabel"),
              disableAutocompleteLabel: t("search.disableAutocompleteLabel"),
            }}
            suggestions={suggestions}
            suggestionsLoading={suggestionsLoading}
            onSuggestionSelect={handleSuggestionSelect}
            autocompleteEnabled={autocompleteEnabled}
            onAutocompleteEnabledChange={setAutocompleteEnabled}
            resultAction={hasSearchResults ? {
              label: t("search.export_csv"),
              loadingLabel: t("search.exporting_csv"),
              isLoading: exporting,
              onPress: () => void handleExport(),
            } : undefined}
            mediaTypes={availableMediaTypes ?? []}
            genres={availableGenres ?? []}
            plexConfigured={plexConfigured}
          />
        </div>
        {exportFailed && (
          <p className="pb-2 text-sm text-danger" role="alert">
            {t("search.export_failed")}
          </p>
        )}
      </div>

      <div ref={resultsContainerRef} className="bg-background/95 -mx-2 px-2 min-h-0 flex-1 overflow-y-auto pt-4">
        <div className="space-y-4">
          {searchResult !== undefined && displayItems.map((displayItem) => {
            if (displayItem.type === "collection") {
              return imageBaseUrl ? (
                <MovieCardDeck
                  key={displayItem.key}
                  items={[displayItem.item]}
                  loadUserFlagsForMovie={loadUserFlagsForMovie}
                  imageBaseUrl={imageBaseUrl}
                  posterImageBaseUrl={posterImageBaseUrl}
                  getSourceBadge={(movie) =>
                    plexResults.some((plexMovie) =>
                      hasObviousPlexMatch(movie, plexMovie) ||
                      hasSameTmdbId(movie, plexMovie) ||
                      hasSameMovieTitle(movie, plexMovie),
                    ) ? "PLEX" : undefined
                  }
                  getPlexNameMatch={(movie) =>
                    plexResults.some((plexMovie) => hasSameMovieTitle(movie, plexMovie)) &&
                    !plexResults.some((plexMovie) =>
                      hasObviousPlexMatch(movie, plexMovie) || hasSameTmdbId(movie, plexMovie),
                    )
                  }
                  getDetailsUrl={(movie) => typeof appBasePath === "string" ? `${appBasePath}/details/${movie.id}` : undefined}
                  loadSeenDatesForMovie={loadSeenDatesForMovie}
                  updateFlagsForMovie={updateUserFlagsForMovie}
                  setUserSeenDateForMovie={setUserSeenDateForMovie}
                  deleteUserSeenDateForMovie={deleteUserSeenDateForMovie}
                  movieCardLangResources={movieCardLangResources}
                />
              ) : null;
            }

            const result = displayItem.result;
            return (
              <MovieCard
                key={displayItem.key}
                movie={{
                  id: `plex-${result.id}`,
                  title: result.title,
                  subtitle: "",
                  plot: result.plot,
                  runtime: result.runtime,
                  rating: result.rating == null ? undefined : String(result.rating),
                  genres: result.genres,
                  mediaType: "Plex",
                  ownerid: 0,
                  istv: result.kind === "TV",
                }}
                imageUrl={result.hasPoster
                  ? `${appBasePath ?? ""}/api/plex/poster/${encodeURIComponent(result.id)}`
                  : `${appBasePath ?? ""}/not_found.jpg`}
                bodyBackgroundImageUrl={result.hasPoster
                  ? `${appBasePath ?? ""}/api/plex/poster/${encodeURIComponent(result.id)}`
                  : undefined}
                sourceBadge="PLEX"
                showUserFlags={false}
                showMarkAsSeenButtons={false}
                loadSeenDatesForMovie={async () => []}
                loadUserFlagsForMovie={async (movieId) => ({
                  movieId,
                  isFavorite: false,
                  isWatchAgain: false,
                })}
                updateFlagsForMovie={async () => undefined}
                setUserSeenDateForMovie={async () => undefined}
                deleteUserSeenDateForMovie={async () => undefined}
                langResources={movieCardLangResources}
              />
            );
          })}
          {plexConfigured && filters.includePlex && searchResult !== undefined && plexSearchFailed && (
            <p className="text-sm text-warning">Plex search is unavailable right now.</p>
          )}
        </div>

        <ResultsStatusIndicator
          isLoading={loading}
          hasNoResults={searchResult?.length === 0 && (!filters.includePlex || plexSearchConfigured === false || plexResults.length === 0)}
          hasNoMoreResults={
            searchResult?.length === totalMoviesCount && totalMoviesCount !== 0
          }
        />

        <PageEndObserver onIntersect={handleNextPageTrigger} rootRef={resultsContainerRef} />
      </div>
    </div>
  );
};
