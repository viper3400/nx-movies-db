import { getAllowedSession } from "../../../../services/actions/getAllowedSession";

export async function GET(_request: Request, context: RouteContext<"/api/plex/item/[ratingKey]">) {
  if (!await getAllowedSession()) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { ratingKey } = await context.params;
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(ratingKey)) return Response.json({ error: "Invalid Plex rating key." }, { status: 400 });
  const base = process.env.PLEX_URL?.trim();
  const token = process.env.PLEX_TOKEN?.trim();
  if (!base || !token) return Response.json({ error: "Plex is not configured." }, { status: 404 });
  try {
    const url = new URL(`/library/metadata/${encodeURIComponent(ratingKey)}`, `${base.replace(/\/+$/, "")}/`);
    url.searchParams.set("includeGuids", "1");
    const response = await fetch(url, { headers: { Accept: "application/json", "X-Plex-Token": token }, cache: "no-store", signal: AbortSignal.timeout(10_000) });
    if (!response.ok) return Response.json({ error: "Plex item not found." }, { status: 404 });
    const item = (await response.json())?.MediaContainer?.Metadata?.[0];
    if (!item?.ratingKey || !item?.title) return Response.json({ error: "Plex item not found." }, { status: 404 });
    const tmdbId = (item.Guid ?? [])
      .map((guid: { id?: string }) => guid.id?.match(/(?:tmdb|themoviedb):\/\/(\d+)(?:[?/#]|$)/i)?.[1])
      .find((value: string | undefined) => value && Number.isSafeInteger(Number(value)) && Number(value) > 0);
    return Response.json({
      id: String(item.ratingKey), title: item.title, plot: item.summary ?? "", runtime: typeof item.duration === "number" ? Math.round(item.duration / 60_000) : undefined,
      rating: item.audienceRating ?? item.rating, genres: (item.Genre ?? []).map((genre: { tag?: string }) => genre.tag).filter(Boolean),
      istv: item.type === "show", hasPoster: Boolean(item.thumb), tmdbId: tmdbId ?? null,
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return Response.json({ error: "Could not connect to Plex." }, { status: 502 });
  }
}
