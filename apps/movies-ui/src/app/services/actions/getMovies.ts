"use server";

import { gql, type TypedDocumentNode } from "@apollo/client";

import { getClient } from "../../../lib/apollocient";
import { matchPlexItem, resolvePlexMatches, resolvePlexMatchesWhenReady, type PlexDatabaseCandidate, type PlexItem } from "../../../lib/plex-matching.server";
import { getAllowedSession } from "./getAllowedSession";

// GraphQL query
type GetMoviesResult = {
  videos: {
    videos: Array<{
      title: string;
      diskid?: string;
      genres: string[];
      subtitle: string;
      mediaType: string;
      filename?: string | null;
      ownerid: number;
      istv: boolean;
      runtime: number | null;
      rating: string | null;
      id: string;
      imdbID?: string | null;
      plot: string;
    }>;
    requestMeta: {
      totalCount: number;
    };
  };
};

type GetMoviesVariables = {
  title: string;
  diskid: string;
  excludedIds: string[];
  deleteMode: string; // GraphQL enum DeleteMode
  tvSeriesMode: string; // GraphQL enum TvSeriesMode
  filterFavorites: boolean;
  filterFlagged: boolean;
  mediaType: string[];
  genreIds: number[];
  randomOrder: boolean;
  userName: string;
  take: number;
  skip: number;
};

const getMovieByTitle: TypedDocumentNode<GetMoviesResult, GetMoviesVariables> = gql`
  query GetMovies(
    $title: String!,
    $diskid: String!,
    $excludedIds: [String!]!,
    $deleteMode: DeleteMode,
    $tvSeriesMode: TvSeriesMode,
    $filterFavorites: Boolean!,
    $filterFlagged: Boolean!,
    $mediaType: [String!]!,
    $genreIds: [Int!]!,
    $randomOrder: Boolean!,
    $userName: String!,
    $take: Int!,
    $skip: Int!)
    {
    videos(
      title: $title,
      diskid: $diskid,
      excludedIds: $excludedIds,
      deleteMode: $deleteMode,
      tvSeriesMode: $tvSeriesMode
      filterFavorites: $filterFavorites,
      filterFlagged: $filterFlagged,
      mediaType: $mediaType,
      genreIds: $genreIds,
      randomOrder: $randomOrder,
      userName: $userName,
      queryPlot: true,
      take: $take,
      skip: $skip)
      {
      videos {
        title
        diskid
        genres
        subtitle
        mediaType
        filename
        ownerid
        istv
        runtime
        rating
        id
        imdbID
        plot
      }
      requestMeta {
        totalCount
      }
    }
  }
`;

export async function getMovies(
  searchString: string,
  deleteMode: string,
  tvSeriesMode: string,
  filterFavorites: boolean,
  filterFlagged: boolean,
  filterRandom: boolean,
  mediaType: string[],
  excludedIds: string[],
  userName: string,
  take: number,
  skip: number,
  genreIds: number[] = [],
  includePlexMatches = true) {

  let searchTitle = "";
  let searchDiskId = "";
  const diskidRegex = /^R\d{2}F\d/;

  // Determine if the search string is a title or disk ID
  diskidRegex.test(searchString)
    ? (searchDiskId = searchString)
    : (searchTitle = searchString);

  const variables: GetMoviesVariables = {
    title: searchTitle,
    diskid: searchDiskId,
    excludedIds,
    deleteMode: deleteMode,
    tvSeriesMode: tvSeriesMode,
    filterFavorites: filterFavorites,
    filterFlagged: filterFlagged,
    mediaType: mediaType,
    genreIds,
    randomOrder: filterRandom,
    userName: userName,
    take: take,
    skip: skip
  };

  const { data, error } = await getClient().query<GetMoviesResult, GetMoviesVariables>({
    query: getMovieByTitle,
    variables,
    fetchPolicy: filterRandom ? "no-cache" : undefined,
  });
  if (error) throw new Error(error.message);
  if (includePlexMatches && data?.videos?.videos) {
    const matches = await resolvePlexMatches(data.videos.videos);
    return {
      ...data,
      videos: {
        ...data.videos,
        videos: data.videos.videos.map((video, index) => ({ ...video, plexMatch: matches[index] })),
      },
    };
  }
  return data;

}

type PlexDedupCandidate = { plexId: string; item: PlexItem; paths: string[] };

export async function getPlexMatchesWhenReady(candidates: PlexDatabaseCandidate[]) {
  if (!await getAllowedSession()) return candidates.map(() => ({ matched: false, nameOnly: false }));
  return resolvePlexMatchesWhenReady(candidates);
}

type PlexDeduplicationResult = {
  videos: {
    videos: Array<PlexDatabaseCandidate & { id: string }>;
    requestMeta: { totalCount: number };
  };
};
type PlexDeduplicationVariables = {
  title: string;
  diskid: string;
  deleteMode: string;
  tvSeriesMode: string;
  filterFavorites: boolean;
  filterFlagged: boolean;
  mediaType: string[];
  genreIds: number[];
  userName: string;
  take: number;
  skip: number;
};

const getMoviesForPlexDeduplication: TypedDocumentNode<PlexDeduplicationResult, PlexDeduplicationVariables> = gql`
  query GetMoviesForPlexDeduplication(
    $title: String!, $diskid: String!, $deleteMode: DeleteMode, $tvSeriesMode: TvSeriesMode,
    $filterFavorites: Boolean!, $filterFlagged: Boolean!, $mediaType: [String!]!, $genreIds: [Int!]!,
    $userName: String!, $take: Int!, $skip: Int!
  ) {
    videos(
      title: $title, diskid: $diskid, deleteMode: $deleteMode, tvSeriesMode: $tvSeriesMode,
      filterFavorites: $filterFavorites, filterFlagged: $filterFlagged, mediaType: $mediaType,
      genreIds: $genreIds, userName: $userName, queryPlot: false, take: $take, skip: $skip
    ) {
      videos { id title filename imdbID istv }
      requestMeta { totalCount }
    }
  }
`;

export async function getPlexDatabaseMatches(
  searchString: string,
  deleteMode: string,
  tvSeriesMode: string,
  filterFavorites: boolean,
  filterFlagged: boolean,
  mediaType: string[],
  userName: string,
  genreIds: number[],
  plexCandidates: PlexDedupCandidate[],
) {
  const matches = new Map<string, { id: string; nameOnly: boolean }>();
  if (!plexCandidates.length) return matches;
  const isDiskId = /^R\d{2}F\d/.test(searchString);
  let skip = 0;
  let totalCount = 0;
  do {
    const { data, error } = await getClient().query({
      query: getMoviesForPlexDeduplication,
      variables: {
        title: isDiskId ? "" : searchString,
        diskid: isDiskId ? searchString : "",
        deleteMode,
        tvSeriesMode,
        filterFavorites,
        filterFlagged,
        mediaType,
        genreIds,
        userName,
        take: 100,
        skip,
      },
      fetchPolicy: "no-cache",
    });
    if (error) throw new Error(error.message);
    const page = data?.videos?.videos ?? [];
    totalCount = data?.videos?.requestMeta?.totalCount ?? 0;
    for (const candidate of page) {
      for (const plex of plexCandidates) {
        if (matches.has(plex.plexId)) continue;
        const match = matchPlexItem(candidate, plex.item, plex.paths);
        if (match) matches.set(plex.plexId, { id: String(candidate.id), nameOnly: match.nameOnly });
      }
    }
    if (matches.size === plexCandidates.length || !page.length) break;
    skip += page.length;
  } while (skip < totalCount);
  return matches;
}
