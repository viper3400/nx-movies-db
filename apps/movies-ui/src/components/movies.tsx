"use client";

import { useRef } from "react";
import { MovieCardDeck, ResultsStatusIndicator, SearchForm } from "@nx-movies-db/shared-ui";
import { MoviesDbSession } from "../interfaces";
import PageEndObserver from "./page-end-observer";
import { groupTvSeasons } from "./group-tv-seasons";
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
}

export const MovieComponent = ({ session }: MovieComponentProperties) => {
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
    isDefaultFilter,
    handleNextPageTrigger,
  } = useMovieSearch({ session, availableMediaTypes, availableGenres });

  const { t } = useTranslation();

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
          />
        </div>
        {exportFailed && (
          <p className="pb-2 text-sm text-danger" role="alert">
            {t("search.export_failed")}
          </p>
        )}
      </div>

      <div ref={resultsContainerRef} className="bg-background/95 -mx-2 px-2 min-h-0 flex-1 overflow-y-auto pt-4">
        <div>
          {searchResult && imageBaseUrl && (
            <MovieCardDeck
              items={groupTvSeasons(searchResult, filters.stackTvSeasons)}
              loadUserFlagsForMovie={loadUserFlagsForMovie}
              imageBaseUrl={imageBaseUrl}
              posterImageBaseUrl={posterImageBaseUrl}
              getDetailsUrl={(movie) => typeof appBasePath === "string" ? `${appBasePath}/details/${movie.id}` : undefined}
              loadSeenDatesForMovie={loadSeenDatesForMovie}
              updateFlagsForMovie={updateUserFlagsForMovie}
              setUserSeenDateForMovie={setUserSeenDateForMovie}
              deleteUserSeenDateForMovie={deleteUserSeenDateForMovie}
              movieCardLangResources={{
                seenTodayLabel: t("movie_card.seen_today"),
                chooseDateLabel: t("movie_card.choose_date"),
                deletedEntryLabel: t("movie_card.deleted_entry"),
                editLabel: t("movie_card.edit_label")
              }}
            />
          )}
        </div>

        <ResultsStatusIndicator
          isLoading={loading}
          hasNoResults={searchResult?.length === 0}
          hasNoMoreResults={
            searchResult?.length === totalMoviesCount && totalMoviesCount !== 0
          }
        />

        <PageEndObserver onIntersect={handleNextPageTrigger} rootRef={resultsContainerRef} />
      </div>
    </div>
  );
};
