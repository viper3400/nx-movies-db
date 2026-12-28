import { getAllowedSession } from "../../../services/actions/getAllowedSession";

type PlexMetadata = {
  ratingKey?: string;
  title?: string;
  year?: number;
  type?: string;
  summary?: string;
  thumb?: string;
  duration?: number;
  rating?: number | string;
  audienceRating?: number | string;
  Genre?: Array<{ tag?: string }>;
  Media?: Array<{ Part?: Array<{ file?: string }> }>;
  Part?: Array<{ file?: string }>;
  file?: string;
};

export async function GET(request: Request) {
  const session = await getAllowedSession();
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  const suggestionsOnly = new URL(request.url).searchParams.get("suggestions") === "true";
  if (!query || query.length > 200) {
    return Response.json({ results: [], configured: Boolean(process.env.PLEX_URL && process.env.PLEX_TOKEN) });
  }

  const plexUrl = process.env.PLEX_URL?.trim();
  const plexToken = process.env.PLEX_TOKEN?.trim();
  if (!plexUrl || !plexToken) {
    return Response.json({ results: [], configured: false }, { headers: { "Cache-Control": "no-store" } });
  }

  try {
    const payloads = await Promise.all([1, 2].map(async (type) => {
      const url = new URL("/search", `${plexUrl.replace(/\/+$/, "")}/`);
      url.searchParams.set("query", query);
      url.searchParams.set("type", String(type));
      const response = await fetch(url, {
        headers: {
          Accept: "application/json",
          "X-Plex-Token": plexToken,
          "X-Plex-Product": "Movies Collection",
          "X-Plex-Client-Identifier": "nx-movies-db",
        },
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
        const detailsPath = item.type === "show"
          ? `/library/metadata/${encodeURIComponent(item.ratingKey)}/allLeaves`
          : `/library/metadata/${encodeURIComponent(item.ratingKey)}`;
        const detailsUrl = new URL(
          detailsPath,
          `${plexUrl.replace(/\/+$/, "")}/`,
        );
        detailsUrl.searchParams.set("includeMedia", "1");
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
        const details = await detailsResponse.json();
        const detailItems: PlexMetadata[] = details?.MediaContainer?.Metadata ?? [];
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

    const completeMetadata = suggestionsOnly
      ? uniqueMetadata
      : await Promise.all(uniqueMetadata.map(fetchFullMetadata));
    const results = completeMetadata
      .filter((item) => item.ratingKey && item.title)
      .slice(0, 50)
      .map((item) => ({
        id: String(item.ratingKey),
        title: item.title as string,
        year: typeof item.year === "number" ? item.year : undefined,
        kind: item.type === "show" ? "TV" : item.type === "movie" ? "Movie" : "Plex",
        plot: item.summary ?? "",
        runtime: typeof item.duration === "number" ? Math.round(item.duration / 60_000) : undefined,
        rating: item.audienceRating ?? item.rating,
        genres: (item.Genre ?? []).map((genre) => genre.tag).filter((tag): tag is string => Boolean(tag)),
        filePaths: getFilePaths(item),
        hasPoster: Boolean(item.thumb),
      }));

    return Response.json({ results, configured: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Could not connect to Plex." }, { status: 502 });
  }
}
