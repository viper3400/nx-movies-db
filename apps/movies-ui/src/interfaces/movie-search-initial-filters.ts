import { MovieSearchFilters } from "@nx-movies-db/shared-ui";

export const moviesSearchInitialFilters: MovieSearchFilters = {
  deleteMode: "INCLUDE_DELETED",
  tvSeriesMode: "INCLUDE_TVSERIES",
  filterForFavorites: false,
  filterForWatchAgain: false,
  filterForMediaTypes: [],
  filterForGenres: [],
  includePlex: false,
  randomExcludeDeleted: true,
  stackTvSeasons: true,
};
