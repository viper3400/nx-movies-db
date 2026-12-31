"use server";

import { signApiToken } from "../../../lib/graphql-auth";
import { getAllowedSession } from "./getAllowedSession";

export interface ManagedGenre {
  id: number;
  name: string;
  movieCount: number;
}
export interface ProviderGenreMapping {
  id: number; provider: string; scope: string; providerKey: string; label: string; genreId: number;
}
export interface TmdbGenre { id: number; name: string; scope: "movie" | "tv"; }
export interface PlexGenre { id: string; name: string; scope: string; sectionTitle?: string; sectionType?: string; }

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
const MAPPINGS_QUERY = "query ProviderGenreMappings { providerGenreMappings { id provider scope providerKey label genreId } }";
const ASSIGN_MAPPING = `mutation AssignProviderGenre($provider: String!, $scope: String!, $providerKey: String!, $label: String!, $genreId: Int!) {
  assignProviderGenre(provider: $provider, scope: $scope, providerKey: $providerKey, label: $label, genreId: $genreId) { id provider scope providerKey label genreId }
}`;
const REMOVE_MAPPING = "mutation RemoveProviderGenreMapping($id: Int!) { removeProviderGenreMapping(id: $id) }";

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

export async function getTmdbGenres(scope: "movie" | "tv"): Promise<ActionResult<TmdbGenre[]>> {
  const session = await getAllowedSession();
  if (!session?.eMail || session.permissions !== 15) return { ok: false, error: "Administrator access is required." };
  const token = process.env.TMDB_READ_ACCESS_TOKEN;
  if (!token) return { ok: false, error: "TMDB_READ_ACCESS_TOKEN is not configured." };
  try {
    const url = new URL(`https://api.themoviedb.org/3/genre/${scope}/list`);
    url.searchParams.set("language", process.env.TMDB_LANGUAGE ?? "en-US");
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`TMDB request failed with status ${response.status}.`);
    const body = await response.json() as { genres?: Array<{ id: number; name: string }> };
    return { ok: true, data: (body.genres ?? []).map(({ id, name }) => ({ id, name, scope })) };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not fetch TMDB genres." };
  }
}

export async function getTmdbGenreMappings() {
  const result = await adminGraphqlRequest<{ providerGenreMappings: ProviderGenreMapping[] }>(MAPPINGS_QUERY);
  return result.ok ? { ok: true as const, data: result.data.providerGenreMappings } : result;
}
export async function assignTmdbGenreMapping(scope: string, providerKey: string, label: string, genreId: number) {
  const result = await adminGraphqlRequest<{ assignProviderGenre: ProviderGenreMapping }>(ASSIGN_MAPPING, {
    provider: "tmdb", scope, providerKey, label, genreId,
  });
  return result.ok ? { ok: true as const, data: result.data.assignProviderGenre } : result;
}
export async function unassignTmdbGenreMapping(id: number) {
  const result = await adminGraphqlRequest<{ removeProviderGenreMapping: number }>(REMOVE_MAPPING, { id });
  return result.ok ? { ok: true as const, data: result.data.removeProviderGenreMapping } : result;
}

export async function getPlexGenres(): Promise<ActionResult<PlexGenre[]>> {
  const session = await getAllowedSession();
  if (!session?.eMail || session.permissions !== 15) return { ok: false, error: "Administrator access is required." };
  const plexUrl = process.env.PLEX_URL?.trim();
  const plexToken = process.env.PLEX_TOKEN?.trim();
  if (!plexUrl || !plexToken) return { ok: false, error: "Plex is not configured." };
  try {
    const headers = { Accept: "application/json", "X-Plex-Token": plexToken };
    const response = await fetch(new URL("/library/sections", `${plexUrl.replace(/\/+$/, "")}/`), { headers, cache: "no-store" });
    if (!response.ok) throw new Error("Could not load Plex library sections.");
    const body = await response.json() as {
      MediaContainer?: {
        Directory?: Array<{
          key?: string | number;
          title?: string;
          name?: string;
          type?: string;
        }>;
      };
    };
    const sections = body.MediaContainer?.Directory ?? [];
    const catalogs = await Promise.all(sections.map(async (section) => {
      if (section.key == null) return [];
      const catalogResponse = await fetch(new URL(`/library/sections/${encodeURIComponent(String(section.key))}/genre`, `${plexUrl.replace(/\/+$/, "")}/`), { headers, cache: "no-store" });
      if (!catalogResponse.ok) return [];
      const catalog = await catalogResponse.json() as { MediaContainer?: { Directory?: Array<{ id?: string | number; key?: string | number; tag?: string; title?: string }> } };
      return (catalog.MediaContainer?.Directory ?? []).flatMap((genre) => {
        const id = genre.id ?? genre.key;
        const name = genre.tag ?? genre.title;
        const sectionTitle = section.title
          ?? section.name
          ?? (section.type === "movie" ? "Film" : section.type === "show" ? "Serien" : undefined);
        return id == null || !name ? [] : [{
          id: String(id),
          name,
          scope: String(section.key),
          sectionTitle,
          sectionType: section.type,
        }];
      });
    }));
    return { ok: true, data: catalogs.flat().sort((a, b) => a.scope.localeCompare(b.scope) || a.name.localeCompare(b.name)) };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not load Plex genres." };
  }
}

export async function getPlexGenreMappings() {
  const result = await adminGraphqlRequest<{ providerGenreMappings: ProviderGenreMapping[] }>(
    "query PlexProviderGenreMappings { providerGenreMappings(provider: \"plex\") { id provider scope providerKey label genreId } }",
  );
  return result.ok ? { ok: true as const, data: result.data.providerGenreMappings } : result;
}
export async function assignPlexGenreMapping(scope: string, providerKey: string, label: string, genreId: number) {
  const result = await adminGraphqlRequest<{ assignProviderGenre: ProviderGenreMapping }>(ASSIGN_MAPPING, {
    provider: "plex", scope, providerKey, label, genreId,
  });
  return result.ok ? { ok: true as const, data: result.data.assignProviderGenre } : result;
}
export async function unassignPlexGenreMapping(id: number) {
  const result = await adminGraphqlRequest<{ removeProviderGenreMapping: number }>(REMOVE_MAPPING, { id });
  return result.ok ? { ok: true as const, data: result.data.removeProviderGenreMapping } : result;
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
