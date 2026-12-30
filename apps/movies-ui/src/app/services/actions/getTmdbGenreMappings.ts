"use server";

import { gql, type TypedDocumentNode } from "@apollo/client";
import { getClient } from "../../../lib/apollocient";
import type { TmdbGenreMapping } from "./tmdbMetadataMapper";

type GetTmdbGenreMappingsResult = {
  providerGenreMappings: TmdbGenreMapping[];
};

const query: TypedDocumentNode<GetTmdbGenreMappingsResult> = gql`
  query TmdbGenreMappings {
    providerGenreMappings(provider: "tmdb") {
      scope
      providerKey
      genreId
    }
  }
`;

export async function getTmdbGenreMappings(): Promise<TmdbGenreMapping[]> {
  const { data } = await getClient().query<GetTmdbGenreMappingsResult>({
    query,
    fetchPolicy: "no-cache",
  });
  return data?.providerGenreMappings ?? [];
}
