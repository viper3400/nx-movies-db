import { getAllowedSession } from "../../../services/actions/getAllowedSession";
import { signApiToken } from "../../../../lib/graphql-auth";
import { getPlexDatabaseMatches } from "../../../services/actions/getMovies";

type PlexMetadata = {
  ratingKey?: string;
  title?: string;
  year?: number;
  type?: string;
  Guid?: Array<{ id?: string }>;
  librarySectionID?: string | number;
  sectionId?: string | number;
  summary?: string;
  thumb?: string;
  duration?: number;
  rating?: number | string;
  audienceRating?: number | string;
  Genre?: Array<{ tag?: string; id?: string | number; key?: string | number }>;
  Media?: Array<{ Part?: Array<{ file?: string }> }>;
  Part?: Array<{ file?: string }>;
  file?: string;
};

type PlexCatalogGenre = NonNullable<PlexMetadata["Genre"]>[number] & { title?: string };

const genreCatalogCache = new Map<string, { expiresAt: number; genres: PlexCatalogGenre[] }>();
const GENRE_CATALOG_TTL_MS = 5 * 60_000;

export async function GET(request: Request) {
  const session = await getAllowedSession();
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  const suggestionsOnly = new URL(request.url).searchParams.get("suggestions") === "true";
  const params = new URL(request.url).searchParams;
  if (!query || query.length > 200) {
    return Response.json({ results: [], configured: Boolean(process.env.PLEX_URL && process.env.PLEX_TOKEN) });
  }

  const plexUrl = process.env.PLEX_URL?.trim();
  const plexToken = process.env.PLEX_TOKEN?.trim();
  if (!plexUrl || !plexToken) {
    return Response.json({ results: [], configured: false }, { headers: { "Cache-Control": "no-store" } });
  }

  try {
    const plexHeaders = {
      Accept: "application/json",
      "X-Plex-Token": plexToken,
      "X-Plex-Product": "Movies Collection",
      "X-Plex-Client-Identifier": "nx-movies-db",
    };
    const libraryResponse = await fetch(new URL("/library/sections", `${plexUrl.replace(/\/+$/, "")}/`), {
      headers: plexHeaders, cache: "no-store", signal: AbortSignal.timeout(10_000),
    });
    const libraryPayload = libraryResponse.ok ? await libraryResponse.json() : undefined;
    const sections = libraryPayload?.MediaContainer?.Directory ?? [];
    const sectionGenres = new Map<string, PlexCatalogGenre[]>();
    await Promise.all(sections.map(async (section: { key?: string | number }) => {
      if (section.key == null) return;
      const sectionId = String(section.key);
      const cachedCatalog = genreCatalogCache.get(sectionId);
      if (cachedCatalog && cachedCatalog.expiresAt > Date.now()) {
        sectionGenres.set(sectionId, cachedCatalog.genres);
        return;
      }
      try {
        const response = await fetch(new URL(`/library/sections/${encodeURIComponent(sectionId)}/genre`, `${plexUrl.replace(/\/+$/, "")}/`), {
          headers: plexHeaders, cache: "no-store", signal: AbortSignal.timeout(10_000),
        });
        if (!response.ok) return;
        const body = await response.json();
        const genres = body?.MediaContainer?.Directory ?? [];
        sectionGenres.set(sectionId, genres);
        genreCatalogCache.set(sectionId, { genres, expiresAt: Date.now() + GENRE_CATALOG_TTL_MS });
      } catch { /* A missing catalog leaves that section's genres unmapped. */ }
    }));
    let mappings: Array<{ scope: string; providerKey: string; genreId: number }> = [];
    const localGenreNames = new Map<number, string>();
    if (session.eMail && !suggestionsOnly) {
      try {
        const token = await signApiToken({ sub: String(session.ownerId), email: session.eMail, name: session.userName, expiresIn: "1m" });
        const response = await fetch(process.env.GRAPHQL_URL!, {
          method: "POST",
          headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
          body: JSON.stringify({
            query: `query PlexSearchGenres {
              providerGenreMappings(provider: "plex") { scope providerKey genreId }
              genres { id name }
            }`,
          }),
          cache: "no-store",
        });
        if (response.ok) {
          const result = await response.json();
          mappings = result?.data?.providerGenreMappings ?? [];
          for (const { id, name } of result?.data?.genres ?? []) {
            localGenreNames.set(id, name);
          }
        }
      } catch { /* Search remains available when genre mapping lookup fails. */ }
    }
    const payloads = await Promise.all([1, 2].map(async (type) => {
      const url = new URL("/search", `${plexUrl.replace(/\/+$/, "")}/`);
      url.searchParams.set("query", query);
      url.searchParams.set("type", String(type));
      url.searchParams.set("includeGuids", "1");
      const response = await fetch(url, {
        headers: plexHeaders,
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) throw new Error("Plex search failed.");
      return response.json();
    }));
    const containers = payloads.map((payload) => payload?.MediaContainer);
    const metadata: PlexMetadata[] = containers.flatMap((container) => {
      const rawSearchResults = container?.SearchResults ?? container?.SearchResult ?? [];
      const searchResults = Array.isArray(rawSearchResults) ? rawSearchResults : [rawSearchResults];
      return [
        ...(Array.isArray(container?.Metadata) ? container.Metadata : []),
        ...searchResults.flatMap((result: {
          Metadata?: PlexMetadata | PlexMetadata[];
          Video?: PlexMetadata;
          Directory?: PlexMetadata;
        }) => {
          if (Array.isArray(result.Metadata)) return result.Metadata.map((item) => ({ ...result, ...item }));
          if (result.Metadata) return [{ ...result, ...result.Metadata }];
          return [result.Video ?? result.Directory ?? result];
        }),
      ];
    });
    const uniqueMetadata = [...new Map(
      metadata
        .filter((item) => item.ratingKey && item.title)
        .map((item) => [String(item.ratingKey), item]),
    ).values()].slice(0, suggestionsOnly ? 12 : 30);

    const getFilePaths = (item: PlexMetadata) => [
      ...(item.Media ?? []).flatMap((media) => (media.Part ?? []).map((part) => part.file)),
      ...(item.Part ?? []).map((part) => part.file),
      item.file,
    ].filter((file): file is string => Boolean(file));

    const fetchFullMetadata = async (item: PlexMetadata): Promise<PlexMetadata> => {
      if (getFilePaths(item).length || !item.ratingKey) return item;
      try {
        const detailItems: PlexMetadata[] = [];
        let start = 0;
        let total = 0;
        do {
          const detailsPath = item.type === "show"
            ? `/library/metadata/${encodeURIComponent(item.ratingKey)}/allLeaves`
            : `/library/metadata/${encodeURIComponent(item.ratingKey)}`;
          const detailsUrl = new URL(detailsPath, `${plexUrl.replace(/\/+$/, "")}/`);
          detailsUrl.searchParams.set("includeMedia", "1");
          detailsUrl.searchParams.set("includeGuids", "1");
          if (item.type === "show") {
            detailsUrl.searchParams.set("X-Plex-Container-Start", String(start));
            detailsUrl.searchParams.set("X-Plex-Container-Size", "500");
          }
          const detailsResponse = await fetch(detailsUrl, {
            headers: {
              Accept: "application/json",
              "X-Plex-Token": plexToken,
              "X-Plex-Product": "Movies Collection",
              "X-Plex-Client-Identifier": "nx-movies-db",
            },
            cache: "no-store",
            signal: AbortSignal.timeout(10_000),
          });
          if (!detailsResponse.ok) return item;
          const container = (await detailsResponse.json())?.MediaContainer;
          const page: PlexMetadata[] = container?.Metadata ?? [];
          detailItems.push(...page);
          total = Number(container?.totalSize ?? page.length);
          start += page.length;
          if (item.type !== "show" || !page.length) break;
        } while (start < total);
        const fullItem = detailItems[0];
        const detailFilePaths = detailItems.flatMap(getFilePaths);
        if (item.type === "show" && detailFilePaths.length) {
          return {
            ...(fullItem ?? {}),
            ...item,
            Media: [{ Part: detailFilePaths.map((file) => ({ file })) }],
          };
        }
        return fullItem ? { ...item, ...fullItem } : item;
      } catch {
        return item;
      }
    };

    const completeMetadata = await Promise.all(uniqueMetadata.map(fetchFullMetadata));
    const matchedDatabaseMovies = await getPlexDatabaseMatches(
      query,
      params.get("deleteMode") ?? "INCLUDE_DELETED",
      params.get("tvSeriesMode") ?? "INCLUDE_TVSERIES",
      params.get("favorites") === "true",
      params.get("watchAgain") === "true",
      params.getAll("mediaType"),
      session.userName,
      params.getAll("genreId").map(Number).filter(Number.isFinite),
      completeMetadata.map((item) => ({
        plexId: String(item.ratingKey),
        item,
        paths: getFilePaths(item),
      })),
    );
    const getTmdbId = (item: PlexMetadata) => item.Guid
      ?.map((guid) => guid.id?.match(/(?:tmdb|themoviedb):\/\/(\d+)(?:[?/#]|$)/i)?.[1])
      .find((id): id is string => Boolean(id));
    const results = completeMetadata
      .filter((item) => item.ratingKey && item.title)
      .slice(0, 50)
      .map((item) => {
        const section = String(item.librarySectionID ?? item.sectionId ?? "");
        const catalog = sectionGenres.get(section) ?? [];
        const genres = new Set<string>();
        const genreIds = new Set<number>();
        for (const genre of item.Genre ?? []) {
          const itemKey = genre.id ?? genre.key;
          const label = genre.tag?.trim().toLocaleLowerCase();
          const entries = itemKey != null
            ? catalog.filter((entry) => String(entry.id ?? "") === String(itemKey) || String(entry.key ?? "") === String(itemKey))
            : catalog.filter((entry) => label && (entry.tag ?? entry.title)?.trim().toLocaleLowerCase() === label);
          const entry = entries.length === 1 ? entries[0] : undefined;
          const key = entry?.id ?? entry?.key ?? itemKey;
          const localNames: string[] = [];
          for (const mapping of mappings) {
            if (key == null || mapping.scope !== section || mapping.providerKey !== String(key)) continue;
            genreIds.add(mapping.genreId);
            const name = localGenreNames.get(mapping.genreId);
            if (name) localNames.push(name);
          }
          for (const name of localNames.length ? localNames : genre.tag ? [genre.tag] : []) {
            genres.add(name);
          }
        }
        return {
          id: String(item.ratingKey),
          tmdbId: getTmdbId(item),
          title: item.title as string,
          year: typeof item.year === "number" ? item.year : undefined,
          kind: item.type === "show" ? "TV" : item.type === "movie" ? "Movie" : "Plex",
          plot: item.summary ?? "",
          runtime: typeof item.duration === "number" ? Math.round(item.duration / 60_000) : undefined,
          rating: item.audienceRating ?? item.rating,
          genres: [...genres],
          genreIds: [...genreIds],
          matchedDatabaseMovie: matchedDatabaseMovies.get(String(item.ratingKey)),
          hasPoster: Boolean(item.thumb),
        };
      });

    return Response.json({ results, configured: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Could not connect to Plex." }, { status: 502 });
  }
}
