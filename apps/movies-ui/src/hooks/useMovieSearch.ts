import { useState, useEffect, FormEvent, useRef } from "react";
import { getMovieSuggestions, getMovies, getUserSearchPreferences, saveUserSearchPreferences, MovieSuggestion } from "../app/services/actions";
import { Movie, moviesSearchInitialFilters } from "../interfaces";
import { DeleteMode, MovieSearchFilters } from "@nx-movies-db/shared-ui";
import { PressEvent } from "@heroui/react";
import { downloadMoviesCsv, moviesToCsv } from "../lib/movies-csv";

interface UseMovieSearchProps {
  session: { userName: string };
  availableMediaTypes: Array<{ label: string; value: string }>;
  availableGenres: Array<{ label: string; value: string }>;
  plexAvailable?: boolean;
}

const SEARCH_STATE_KEY = "moviesSearchState";
const TAB_SEARCH_TEXT_KEY = "moviesSearchText";
const RECENT_RANDOM_HISTORY_LIMIT = 100;
const SUGGESTION_DEBOUNCE_MS = 250;

const getSuggestionRank = (suggestion: MovieSuggestion, query: string) => {
  const normalizedQuery = query.toLocaleLowerCase();
  const title = suggestion.title?.toLocaleLowerCase() ?? "";
  const subtitle = suggestion.subtitle?.toLocaleLowerCase() ?? "";
  const diskId = suggestion.diskid?.toLocaleLowerCase() ?? "";

  if (title === normalizedQuery) return 0;
  if (title.startsWith(normalizedQuery)) return 1;
  if (title.includes(normalizedQuery)) return 2;
  if (subtitle.includes(normalizedQuery)) return 3;
  if (diskId.startsWith(normalizedQuery)) return 4;
  return 5;
};

// Helper to map IDs to labels
const getNameFromId = (ids: string[], options: Array<{ label: string; value: string }>): string[] =>
  ids
    .map(id => options.find(o => o.value === id)?.label)
    .filter((lbl): lbl is string => Boolean(lbl));

type SearchState = {
  filters: MovieSearchFilters;
  searchText: string;
  recentRandomMovieIds: string[];
  autocompleteEnabled: boolean;
};

const parseFilters = (value: unknown): MovieSearchFilters | undefined => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  return { ...moviesSearchInitialFilters, ...(value as Partial<MovieSearchFilters>) };
};

type LastSearch = {
  query: string;
  filters: MovieSearchFilters;
  random: boolean;
};

export type PlexSearchResult = {
  id: string;
  title: string;
  year?: number;
  kind: string;
  plot: string;
  runtime?: number;
  rating?: number | string;
  genres: string[];
  genreIds?: number[];
  matchedDatabaseMovie?: { id: string; nameOnly: boolean };
  hasPoster: boolean;
};

const plexSearchUrl = (query: string, filters: MovieSearchFilters, mediaTypes: string[]) => {
  const params = new URLSearchParams({ q: query });
  params.set("deleteMode", filters.deleteMode);
  params.set("tvSeriesMode", filters.tvSeriesMode);
  if (filters.filterForFavorites) params.set("favorites", "true");
  if (filters.filterForWatchAgain) params.set("watchAgain", "true");
  mediaTypes.forEach((type) => params.append("mediaType", type));
  filters.filterForGenres.forEach((genreId) => params.append("genreId", genreId));
  return `/api/plex/search?${params.toString()}`;
};

export const mergeRecentRandomMovieIds = (currentIds: string[], newIds: string[], limit = RECENT_RANDOM_HISTORY_LIMIT) =>
  [...currentIds, ...newIds].reduce<string[]>((acc, id) => {
    const normalizedId = String(id);
    const existingIndex = acc.indexOf(normalizedId);
    if (existingIndex !== -1) {
      acc.splice(existingIndex, 1);
    }
    acc.push(normalizedId);
    return acc.slice(-limit);
  }, []);

export function useMovieSearch({
  session,
  availableMediaTypes,
  availableGenres,
  plexAvailable = false,
}: UseMovieSearchProps) {
  // Helpers for robust equality and normalization
  const sameSet = (a: string[] = [], b: string[] = []) => {
    if (a.length !== b.length) return false;
    const aa = [...a].sort();
    const bb = [...b].sort();
    return aa.every((v, i) => v === bb[i]);
  };

  const equalFilters = (a: MovieSearchFilters, b: MovieSearchFilters) =>
    a.deleteMode === b.deleteMode &&
    a.tvSeriesMode === b.tvSeriesMode &&
    a.filterForFavorites === b.filterForFavorites &&
    a.filterForWatchAgain === b.filterForWatchAgain &&
    a.includePlex === b.includePlex &&
    sameSet(a.filterForMediaTypes, b.filterForMediaTypes) &&
    sameSet(a.filterForGenres, b.filterForGenres) &&
    a.randomExcludeDeleted === b.randomExcludeDeleted &&
    a.stackTvSeasons === b.stackTvSeasons;

  const normalizeFilters = (f: MovieSearchFilters): MovieSearchFilters => ({
    ...f,
    // sort for stable comparisons and persistence
    filterForMediaTypes: [...(f.filterForMediaTypes ?? [])].sort(),
    filterForGenres: [...(f.filterForGenres ?? [])].sort(),
  });
  // Search text/history remain browser-local; filters are loaded per user from the database.
  const legacyPreferencesRef = useRef<any>(null);
  const [searchState, setSearchState] = useState<SearchState>(() => {
    let tabSearchText = "";
    let stored: any;
    try {
      stored = JSON.parse(localStorage.getItem(SEARCH_STATE_KEY) ?? "null");
      legacyPreferencesRef.current = stored;
      tabSearchText = sessionStorage.getItem(TAB_SEARCH_TEXT_KEY) ?? "";
    } catch {
      // Storage can be unavailable in restricted browser contexts.
    }
    return {
      filters: normalizeFilters(moviesSearchInitialFilters),
      searchText: tabSearchText,
      recentRandomMovieIds: Array.isArray(stored?.recentRandomMovieIds)
        ? stored.recentRandomMovieIds.map((id: string | number) => String(id))
        : [],
      autocompleteEnabled: stored?.autocompleteEnabled !== false,
    };
  });
  const [preferencesLoaded, setPreferencesLoaded] = useState(false);

  const { filters, searchText, recentRandomMovieIds, autocompleteEnabled } = searchState;
  const [searchResult, setSearchResult] = useState<Movie[]>();
  const [plexResults, setPlexResults] = useState<PlexSearchResult[]>([]);
  const [plexConfigured, setPlexConfigured] = useState<boolean | undefined>();
  const [plexSearchFailed, setPlexSearchFailed] = useState(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [exporting, setExporting] = useState(false);
  const [exportFailed, setExportFailed] = useState(false);
  const [isDefaultFilter, setIsDefaultFilter] = useState<boolean>(true);
  const [totalMoviesCount, setTotalMoviesCount] = useState<number>(0);
  const [suggestions, setSuggestions] = useState<MovieSuggestion[] | undefined>();
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const suggestionRequestRef = useRef(0);
  const currentPageRef = useRef<number | null>(null);
  const nextPageRef = useRef<number>(1);
  const loadingRef = useRef(false);
  const randomSearchRef = useRef(false);
  const lastSearchRef = useRef<LastSearch | null>(null);

  const [currentPage, setCurrentPage] = useState<number | null>(null);
  const [nextPage, setNextPage] = useState<number>(1);

  // Keep refs in sync with state
  useEffect(() => {
    currentPageRef.current = currentPage;
  }, [currentPage]);
  useEffect(() => {
    nextPageRef.current = nextPage;
  }, [nextPage]);
  useEffect(() => {
    loadingRef.current = loading;
  }, [loading]);

  useEffect(() => {
    let active = true;
    setPreferencesLoaded(false);
    void getUserSearchPreferences(session.userName).then((stored) => {
      if (!active) return;
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          const filters = parseFilters(parsed?.filters ?? parsed);
          if (filters) setSearchState((prev) => ({ ...prev, filters: normalizeFilters(filters) }));
          if (typeof parsed?.autocompleteEnabled === "boolean") {
            setSearchState((prev) => ({ ...prev, autocompleteEnabled: parsed.autocompleteEnabled }));
          }
        } catch {
          // Ignore malformed persisted preferences and use the app defaults.
        }
      } else {
        // One-time migration for users who already have browser-stored filters.
        try {
          const legacyState = legacyPreferencesRef.current;
          const legacy = parseFilters(legacyState?.filters);
          if (legacy) setSearchState((prev) => ({ ...prev, filters: normalizeFilters(legacy) }));
          if (typeof legacyState?.autocompleteEnabled === "boolean") {
            setSearchState((prev) => ({ ...prev, autocompleteEnabled: legacyState.autocompleteEnabled }));
          }
        } catch {
          // Ignore malformed legacy state.
        }
      }
      setPreferencesLoaded(true);
    }).catch(() => {
      if (active) setPreferencesLoaded(true);
    });
    return () => { active = false; };
  }, [session.userName]);

  // Keep non-filter conveniences local, while filter preferences live in the database.
  useEffect(() => {
    const {
      searchText: tabSearchText,
      filters: _filters,
      autocompleteEnabled: _autocompleteEnabled,
      ...localState
    } = searchState;
    localStorage.setItem(SEARCH_STATE_KEY, JSON.stringify(localState));
    try {
      sessionStorage.setItem(TAB_SEARCH_TEXT_KEY, tabSearchText);
    } catch {
      // Storage can be unavailable in restricted browser contexts.
    }
  }, [searchState]);

  useEffect(() => {
    if (preferencesLoaded) {
      void saveUserSearchPreferences(session.userName, JSON.stringify({ filters, autocompleteEnabled })).catch((error) => {
        console.error("Failed to save user search preferences", error);
      });
    }
  }, [filters, autocompleteEnabled, preferencesLoaded, session.userName]);

  // Compute if filters match initial defaults (order-insensitive)
  useEffect(() => {
    setIsDefaultFilter(equalFilters(filters, moviesSearchInitialFilters));
  }, [filters]);

  useEffect(() => {
    const query = searchText.trim();
    const requestId = ++suggestionRequestRef.current;

    if (!autocompleteEnabled || query.length < 2) {
      setSuggestions(undefined);
      setSuggestionsLoading(false);
      return;
    }

    setSuggestions(undefined);
    setSuggestionsLoading(true);
    const timeout = window.setTimeout(() => {
      const suggestionArgs = {
        query,
        deleteMode: filters.deleteMode,
        tvSeriesMode: filters.tvSeriesMode,
        filterFavorites: filters.filterForFavorites,
        filterFlagged: filters.filterForWatchAgain,
        mediaType: getNameFromId(filters.filterForMediaTypes, availableMediaTypes),
        genreIds: filters.filterForGenres.map(Number),
        userName: session.userName,
      };
      const databaseSuggestions = getMovieSuggestions(suggestionArgs).catch(() => []);
      const plexSuggestions = plexAvailable && filters.includePlex
        ? fetch(`${plexSearchUrl(query, filters, suggestionArgs.mediaType)}&suggestions=true`, { cache: "no-store" })
          .then(async (response) => {
            if (!response.ok) return [];
            const data = await response.json();
            return ((data.results ?? []) as PlexSearchResult[]).map((result) => ({
              id: `plex-${result.id}`,
              title: result.title,
              subtitle: null,
              diskid: null,
              matchedDatabaseMovie: result.matchedDatabaseMovie,
              source: "plex" as const,
            }));
          })
          .catch(() => [])
        : Promise.resolve([]);

      void Promise.all([databaseSuggestions, plexSuggestions]).then(([database, plex]) => {
        const matchedDatabase = new Map(plex
          .filter((result) => result.matchedDatabaseMovie)
          .map((result) => [result.matchedDatabaseMovie!.id, result.matchedDatabaseMovie!.nameOnly]));
        const mergedDatabaseSuggestions = database.map((suggestion) => matchedDatabase.has(suggestion.id)
          ? { ...suggestion, source: "plex", sourceNameOnly: matchedDatabase.get(suggestion.id) }
          : suggestion);
        const unmatchedPlexSuggestions = plex
          .filter((plexSuggestion) => !plexSuggestion.matchedDatabaseMovie)
          .map((suggestion) => ({ ...suggestion, sourceNameOnly: false }));
        const sortedSuggestions = [...mergedDatabaseSuggestions, ...unmatchedPlexSuggestions].sort((left, right) => {
          const rankDifference = getSuggestionRank(left, query) - getSuggestionRank(right, query);
          if (rankDifference !== 0) return rankDifference;
          return (left.title ?? "").localeCompare(right.title ?? "", undefined, {
            numeric: true,
            sensitivity: "base",
          });
        });
        if (suggestionRequestRef.current === requestId) {
          setSuggestions(sortedSuggestions);
        }
      }).catch(() => {
        if (suggestionRequestRef.current === requestId) setSuggestions([]);
      }).finally(() => {
        if (suggestionRequestRef.current === requestId) setSuggestionsLoading(false);
      });
    }, SUGGESTION_DEBOUNCE_MS);

    return () => window.clearTimeout(timeout);
  }, [searchText, filters, autocompleteEnabled, availableMediaTypes, availableGenres, session.userName, plexAvailable]);

  useEffect(() => {
    if (randomSearchRef.current === true) {
      randomSearchRef.current = false;
      clearSearchResult();
    }
    else if (searchText.trim() !== "" || searchResult) {
      clearSearchResult();
      executeSearch(0, searchText);
    }

  }, [filters]);

  // Form submit handler: always search, even if searchText is empty
  const handleSearchSubmit = async (e: FormEvent) => {
    e.preventDefault();
    randomSearchRef.current = false;
    clearSearchResult();
    await executeSearch(0, searchText.trim());
  };

  const handleSuggestionSelect = async (suggestion: MovieSuggestion) => {
    const selectedTitle = suggestion.title ?? suggestion.subtitle ?? suggestion.diskid ?? "";
    randomSearchRef.current = false;
    setSearchState(prev => ({ ...prev, searchText: selectedTitle }));
    clearSearchResult();
    await executeSearch(0, selectedTitle);
  };

  const handleRandomSearchRequest = async (e: PressEvent) => {
    setSearchState(prev => ({ ...prev, searchText: "" }));
    clearSearchResult();
    randomSearchRef.current = true;
    await executeSearch(0, "");
  };

  const handleExport = async () => {
    setExporting(true);
    setExportFailed(false);
    try {
      const lastSearch = lastSearchRef.current;
      if (!lastSearch || lastSearch.random) return;
      const exportFilters = lastSearch.filters;
      const mediaTypes = getNameFromId(exportFilters.filterForMediaTypes, availableMediaTypes);
      const batchSize = 100;
      const exportedMovies: Movie[] = [];
      let offset = 0;
      let totalCount = 0;

      do {
        const data = await getMovies(
          lastSearch.query,
          exportFilters.deleteMode,
          exportFilters.tvSeriesMode,
          exportFilters.filterForFavorites,
          exportFilters.filterForWatchAgain,
          false,
          mediaTypes,
          [],
          session.userName,
          batchSize,
          offset,
          exportFilters.filterForGenres.map(Number),
          false,
        );
        const page = data?.videos?.videos ?? [];
        totalCount = data?.videos?.requestMeta?.totalCount ?? 0;
        exportedMovies.push(...page);
        if (page.length === 0) break;
        offset += page.length;
      } while (offset < totalCount);

      const unmatchedPlexMovies = exportFilters.includePlex
        ? plexResults
          .filter((plexMovie) => !plexMovie.matchedDatabaseMovie)
          .map((plexMovie) => ({
            title: plexMovie.title,
            subtitle: "",
          }))
        : [];

      downloadMoviesCsv(moviesToCsv([...exportedMovies, ...unmatchedPlexMovies]));
    } catch (error) {
      console.error("Movie CSV export failed", error);
      setExportFailed(true);
    } finally {
      setExporting(false);
    }
  };

  // Pagination trigger
  const handleNextPageTrigger: () => void = () => {
    // Only allow loading the next page in sequence, and only if a search has been performed
    if (
      currentPage !== null &&
      !loading &&
      searchResult &&
      searchResult.length > 0 &&
      nextPage === currentPage + 1 &&
      totalMoviesCount > searchResult.length
    ) {
      executeSearch(nextPage, searchText);
    }
  };

  // Clear search results and reset pagination
  const clearSearchResult = () => {
    setSearchResult(undefined);
    setCurrentPage(null);
    setNextPage(1);
    setTotalMoviesCount(0);
  };

  // Core search execution
  const executeSearch = async (page: number, customSearchText?: string) => {
    setLoading(true);
    try {
      const query = customSearchText ?? searchText;
      if (page === 0) {
        lastSearchRef.current = {
          query: query.trim(),
          filters: {
            ...filters,
            filterForMediaTypes: [...filters.filterForMediaTypes],
            filterForGenres: [...filters.filterForGenres],
          },
          random: randomSearchRef.current,
        };
      }

      const deleteModeForRequest: DeleteMode =
        randomSearchRef.current && filters.randomExcludeDeleted
          ? "EXCLUDE_DELETED" // user opted to keep deleted titles out of random picks
          : filters.deleteMode;

      const data = await getMovies(
        query,
        deleteModeForRequest,
        filters.tvSeriesMode,
        filters.filterForFavorites,
        filters.filterForWatchAgain,
        randomSearchRef.current,
        getNameFromId(filters.filterForMediaTypes, availableMediaTypes),
        randomSearchRef.current ? recentRandomMovieIds : [],
        session.userName,
        10,
        page * 10,
        filters.filterForGenres.map(Number)
      );

      const list = data?.videos?.videos ?? [];
      const total = data?.videos?.requestMeta?.totalCount ?? 0;
      setTotalMoviesCount(total);
      if (page === 0) {
        setSearchResult(list);
        setCurrentPage(0);
        setNextPage(list.length < total ? 1 : 0);
        if (randomSearchRef.current && list.length > 0) {
          setSearchState(prev => ({
            ...prev,
            recentRandomMovieIds: mergeRecentRandomMovieIds(
              prev.recentRandomMovieIds,
              list.map(movie => movie.id),
            ),
          }));
        }
      } else if (currentPage !== null && page === currentPage + 1) {
        setSearchResult((prev) => (prev ? [...prev, ...list] : list));
        setCurrentPage(page);
        setNextPage((page + 1) * 10 < total ? page + 1 : page);
      }

      if (page === 0) {
        setPlexResults([]);
        setPlexSearchFailed(false);
        setPlexConfigured(undefined);
        if (plexAvailable && filters.includePlex && query.trim()) {
          try {
            const response = await fetch(plexSearchUrl(query.trim(), filters, getNameFromId(filters.filterForMediaTypes, availableMediaTypes)), { cache: "no-store" });
            if (!response.ok) throw new Error("Plex search request failed.");
            const plexData = await response.json();
            setPlexResults(plexData.results ?? []);
            setPlexConfigured(Boolean(plexData.configured));
          } catch {
            setPlexResults([]);
            setPlexSearchFailed(true);
          }
        }
      }

    } finally {
      setLoading(false);
    }
  };

  // Setters for searchText and filters that update the combined state
  const setSearchText = (text: string) =>
    setSearchState(prev => ({ ...prev, searchText: text }));

  const setFilters = (f: MovieSearchFilters) =>
    setSearchState(prev => ({ ...prev, filters: normalizeFilters(f) }));

  const setAutocompleteEnabled = (enabled: boolean) =>
    setSearchState(prev => ({ ...prev, autocompleteEnabled: enabled }));

  return {
    searchText,
    setSearchText,
    invalidSearch: false, // No validation needed
    searchResult,
    plexResults,
    plexConfigured,
    plexSearchFailed,
    loading,
    validateSearch: () => true, // No validation needed
    totalMoviesCount,
    suggestions,
    suggestionsLoading,
    autocompleteEnabled,
    setAutocompleteEnabled,
    filters,
    setFilters,
    preferencesLoaded,
    isDefaultFilter,
    handleSearchSubmit,
    handleSuggestionSelect,
    handleRandomSearchRequest,
    handleExport,
    exporting,
    exportFailed,
    hasSearchResults: searchResult !== undefined && Boolean(lastSearchRef.current) && !lastSearchRef.current?.random,
    clearSearchResult,
    handleNextPageTrigger,
  };
}
