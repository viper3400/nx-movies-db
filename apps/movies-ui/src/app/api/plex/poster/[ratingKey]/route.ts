import { getAllowedSession } from "../../../../services/actions/getAllowedSession";

export async function GET(
  _request: Request,
  context: RouteContext<"/api/plex/poster/[ratingKey]">,
) {
  const session = await getAllowedSession();
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { ratingKey } = await context.params;
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(ratingKey)) {
    return Response.json({ error: "Invalid Plex rating key." }, { status: 400 });
  }

  const plexUrl = process.env.PLEX_URL?.trim();
  const plexToken = process.env.PLEX_TOKEN?.trim();
  if (!plexUrl || !plexToken) return new Response(null, { status: 404 });

  try {
    const url = new URL(
      `/library/metadata/${encodeURIComponent(ratingKey)}/thumb`,
      `${plexUrl.replace(/\/+$/, "")}/`,
    );
    const response = await fetch(url, {
      headers: { "X-Plex-Token": plexToken },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok || !response.body) return new Response(null, { status: 404 });

    return new Response(response.body, {
      headers: {
        "Content-Type": response.headers.get("content-type") ?? "image/jpeg",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return new Response(null, { status: 502 });
  }
}
