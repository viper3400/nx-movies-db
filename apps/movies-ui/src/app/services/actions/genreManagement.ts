"use server";

import { signApiToken } from "../../../lib/graphql-auth";
import { getAllowedSession } from "./getAllowedSession";

export interface ManagedGenre {
  id: number;
  name: string;
  movieCount: number;
}

type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string };
type GraphqlResponse<T> = { data?: T; errors?: Array<{ message?: string }> };

const GENRES_QUERY = `
  query GenresForManagement {
    genresForManagement { id name movieCount }
  }
`;
const CREATE_GENRE = `
  mutation CreateGenre($name: String!) {
    createGenre(name: $name) { id name movieCount }
  }
`;
const RENAME_GENRE = `
  mutation RenameGenre($id: Int!, $name: String!) {
    renameGenre(id: $id, name: $name) { id name movieCount }
  }
`;
const DELETE_GENRE = `
  mutation DeleteUnusedGenre($id: Int!) {
    deleteUnusedGenre(id: $id)
  }
`;

async function adminGraphqlRequest<T>(
  query: string,
  variables?: Record<string, string | number>,
): Promise<ActionResult<T>> {
  const session = await getAllowedSession();
  if (!session?.eMail || session.permissions !== 15) {
    return { ok: false, error: "Administrator access is required." };
  }
  const token = await signApiToken({
    sub: session.ownerId.toString(),
    email: session.eMail,
    name: session.userName,
    expiresIn: "1m",
  });
  const response = await fetch(process.env.GRAPHQL_URL!, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify({ query, variables }),
    cache: "no-store",
  });
  if (!response.ok) return { ok: false, error: "Could not contact the genre service." };
  const result = (await response.json()) as GraphqlResponse<T>;
  const error = result.errors?.[0]?.message;
  if (error) return { ok: false, error };
  if (!result.data) return { ok: false, error: "The genre service returned no data." };
  return { ok: true, data: result.data };
}

export async function getManagedGenres(): Promise<ActionResult<ManagedGenre[]>> {
  const result = await adminGraphqlRequest<{ genresForManagement: ManagedGenre[] }>(GENRES_QUERY);
  return result.ok ? { ok: true, data: result.data.genresForManagement } : result;
}

export async function addGenre(name: string): Promise<ActionResult<ManagedGenre>> {
  const result = await adminGraphqlRequest<{ createGenre: ManagedGenre }>(CREATE_GENRE, { name });
  return result.ok ? { ok: true, data: result.data.createGenre } : result;
}

export async function updateGenreName(
  id: number,
  name: string,
): Promise<ActionResult<ManagedGenre>> {
  const result = await adminGraphqlRequest<{ renameGenre: ManagedGenre }>(RENAME_GENRE, { id, name });
  return result.ok ? { ok: true, data: result.data.renameGenre } : result;
}

export async function removeUnusedGenre(id: number): Promise<ActionResult<number>> {
  const result = await adminGraphqlRequest<{ deleteUnusedGenre: number }>(DELETE_GENRE, { id });
  return result.ok ? { ok: true, data: result.data.deleteUnusedGenre } : result;
}
