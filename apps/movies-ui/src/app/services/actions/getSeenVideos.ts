"use server";

import { gql } from "@apollo/client";
import { getClient } from "../../../lib/apollocient";
import { resolvePlexMatches } from "../../../lib/plex-matching.server";



// GraphQL query
const getSeenVideosGql = gql`
  query GetSeenVideos(
    $viewGroup: String,
    $fromDate: String!,
    $toDate: String!,
    $take: Int!,
    $skip: Int!)
    {
      seenVideos(
        viewGroup: $viewGroup,
        fromDate: $fromDate,
        toDate: $toDate,
        queryPlot: true,
        queryUserSettings: true,
        take: $take,
        skip: $skip) {
      requestMeta {
      totalCount
      }
      SeenEntries {
        movieId
        userName
        viewDate
        video {
          title
          filename
          imdbID
          plot
          genres
          diskid
          favoriteOf
          id
          runtime
          rating
          istv
          mediaType
          ownerid
          subtitle
        }
      }
    }
  }
`;

export async function getSeenVideos(
  viewGroup: string,
  fromDate: string,
  ToDate: string,
  take: number,
  skip: number) {

  const { data } = await getClient().query<{
    seenVideos: { SeenEntries: Array<{ movieId: string; userName: string; viewDate: string; video: Record<string, unknown> }>; requestMeta: { totalCount: number } };
  }>({
    query: getSeenVideosGql,
    variables: {
      viewGroup: viewGroup,
      fromDate: fromDate,
      toDate: ToDate,
      take: take,
      skip: skip
    },
  });

  const result = await data;

  if (!result?.seenVideos) return result;
  const entries = result.seenVideos.SeenEntries;
  const matches = await resolvePlexMatches(entries.map((entry: { video: object }) => entry.video));
  return {
    ...result,
    seenVideos: {
      ...result.seenVideos,
      SeenEntries: entries.map((entry: { video: object }, index: number) => ({
        ...entry,
        video: { ...entry.video, plexMatch: matches[index] },
      })),
    },
  } as unknown as typeof result;
}
