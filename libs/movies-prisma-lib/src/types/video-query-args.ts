export type VideoQueryArgs = {
  ids?: string[];          // Optional string for filtering by id
  excludedIds?: string[];
  title?: string;       // Optional string for filtering by title
  diskid?: string;      // Optional string for filtering by disk ID
  genreIds?: number[];    // Optional local genre IDs for stable filtering
  mediaType?: string[]; // Optional array of strings for filtering by media type
  ownerid?: string;     // Optional string for filtering by owner ID
  queryPlot?: boolean;
  queryUserSettings?: boolean;
  randomOrder?: boolean;
  filterFavorites?: boolean;
  filterFlagged?: boolean;
  userName?: string;
  deleteMode?: string;
  tvSeriesMode?: string;
  skip?: number;
  take?: number;
};
