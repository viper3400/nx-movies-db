"use server";

import { gql, type TypedDocumentNode } from "@apollo/client";

import { getClient } from "../../../lib/apollocient";

export type MovieSuggestion = {
  id: string;
  imdbID?: string | null;
  title: string | null;
  subtitle: string | null;
  diskid: string | null;
  filename?: string | null;
  istv?: boolean;
  kind?: string;
  filePaths?: string[];
  source?: string;
  sourceNameOnly?: boolean;
};

type GetMovieSuggestionsResult = {
  videoSuggestions: MovieSuggestion[];
};

export type GetMovieSuggestionsVariables = {
  query: string;
  deleteMode: string;
  tvSeriesMode: string;
  filterFavorites: boolean;
  filterFlagged: boolean;
  mediaType: string[];
  genreIds?: number[];
  userName: string;
};

const GET_MOVIE_SUGGESTIONS: TypedDocumentNode<
  GetMovieSuggestionsResult,
  GetMovieSuggestionsVariables
> = gql`
  query GetMovieSuggestions(
    $query: String!
    $deleteMode: DeleteMode
    $tvSeriesMode: TvSeriesMode
    $filterFavorites: Boolean!
    $filterFlagged: Boolean!
    $mediaType: [String!]!
    $genreIds: [Int!]
    $userName: String!
  ) {
    videoSuggestions(
      query: $query
      deleteMode: $deleteMode
      tvSeriesMode: $tvSeriesMode
      filterFavorites: $filterFavorites
      filterFlagged: $filterFlagged
      mediaType: $mediaType
      genreIds: $genreIds
      userName: $userName
    ) {
      id
      imdbID
      title
      subtitle
      diskid
      filename
      istv
    }
  }
`;

export async function getMovieSuggestions(variables: GetMovieSuggestionsVariables): Promise<MovieSuggestion[]> {
  const { data, error } = await getClient().query<
    GetMovieSuggestionsResult,
    GetMovieSuggestionsVariables
  >({
    query: GET_MOVIE_SUGGESTIONS,
    variables,
  });

  if (error) throw new Error(error.message);
  return data?.videoSuggestions ?? [];
}
