"use server";

import { gql, type TypedDocumentNode } from "@apollo/client";
import type { Movie } from "../../../interfaces/movie";
import { getClient } from "../../../lib/apollocient";
import { resolvePlexMatches } from "../../../lib/plex-matching.server";

// Result and variables typing
type GetMoviesByIdResult = {
  videos: {
    videos: Movie[];
  };
};

type GetMoviesByIdVariables = {
  ids: string[];
  deleteMode?: string; // matches server enum name DeleteMode in schema
};

// GraphQL query
const getMovieById: TypedDocumentNode<
  GetMoviesByIdResult,
  GetMoviesByIdVariables
> = gql`
  query GetMovies($ids: [String!], $deleteMode: DeleteMode) {
    videos(ids: $ids, queryPlot: true, deleteMode: $deleteMode) {
      videos {
        title
        filename
        imdbID
        diskid
        genres
        subtitle
        mediaType
        ownerid
        rating
        runtime
        istv
        id
        plot
      }
    }
  }
`;

export async function getMoviesById(id: string, deleteMode: string) {
  const { data } = await getClient().query<GetMoviesByIdResult, GetMoviesByIdVariables>({
    query: getMovieById,
    variables: { ids: [id], deleteMode },
  });

  if (!data?.videos) return data?.videos;
  const videos = data.videos.videos;
  const matches = await resolvePlexMatches(videos);
  return { ...data.videos, videos: videos.map((video, index) => ({ ...video, plexMatch: matches[index] })) };
}
