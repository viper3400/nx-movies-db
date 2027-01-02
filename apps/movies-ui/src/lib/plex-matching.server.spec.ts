import { getPlexIndexRefreshStatus, matchPlexItem, refreshPlexIndexNow, resolvePlexMatches, resolvePlexMatchesWhenReady } from "./plex-matching.server";

const originalFetch = Object.getOwnPropertyDescriptor(globalThis, "fetch");

afterEach(() => {
  jest.restoreAllMocks();
  if (originalFetch) Object.defineProperty(globalThis, "fetch", originalFetch);
  else Reflect.deleteProperty(globalThis, "fetch");
});

describe("server-side Plex matching", () => {
  it("matches a movie by TMDB ID", () => {
    expect(matchPlexItem(
      { title: "Different name", imdbID: "tmdb:movie:603", istv: false },
      { type: "movie", ratingKey: "1", Guid: [{ id: "tmdb://603" }] },
    )).toMatchObject({ matched: true, nameOnly: false, ratingKey: "1" });
  });

  it("matches a TV show from a nested episode path", () => {
    expect(matchPlexItem(
      { title: "Series title", filename: "/mnt/video/Series title", istv: true },
      { type: "show", title: "Different label", ratingKey: "2" },
      ["/media/Series title/Season 1/Episode 1.mkv"],
    )).toMatchObject({ matched: true, nameOnly: false });
  });

  it("matches a movie by its normalized folder path", () => {
    expect(matchPlexItem(
      { title: "Unrelated database title", filename: "/mnt/movies/The Blue Room (2024)", istv: false },
      {
        type: "movie",
        title: "Different Plex title",
        ratingKey: "folder-match",
        Media: [{ Part: [{ file: "/media/movies/The Blue Room (2024)/feature.mkv" }] }],
      },
    )).toMatchObject({ matched: true, nameOnly: false, ratingKey: "folder-match" });
  });

  it("uses normalized title as a name-only fallback", () => {
    expect(matchPlexItem(
      { title: "Amélie (2001).mkv", istv: false },
      { type: "movie", title: "Amelie", ratingKey: "3" },
    )).toMatchObject({ matched: true, nameOnly: true });
  });

  it("does not match across movie and TV types", () => {
    expect(matchPlexItem(
      { title: "The Office", istv: false },
      { type: "show", title: "The Office" },
    )).toBeUndefined();
  });

  it("does not match a movie and show with the same TMDB ID", () => {
    expect(matchPlexItem(
      { title: "The Office", imdbID: "tmdb:movie:1234", istv: false },
      { type: "show", title: "The Office", ratingKey: "tv-1234", Guid: [{ id: "tmdb://1234" }] },
    )).toBeUndefined();
  });

  it("retries a failed startup warmup when a database view requests a match", async () => {
    const base = `http://plex-${Date.now()}.example`;
    jest.replaceProperty(process, "env", { ...process.env, PLEX_URL: base, PLEX_TOKEN: "test-token" });
    Object.defineProperty(globalThis, "fetch", {
      configurable: true,
      writable: true,
      value: jest.fn().mockRejectedValue(new Error("Plex is unavailable")),
    });

    const [unavailableMatch] = await resolvePlexMatchesWhenReady([{
      title: "The Library Match for Plex",
      filename: "/movies/the-library-match-for-plex.mkv",
      istv: false,
    }]);
    expect(unavailableMatch.matched).toBe(false);

    jest.mocked(fetch).mockImplementation(async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      if (url.pathname === "/library/sections") {
        return {
          ok: true,
          json: async () => ({ MediaContainer: { Directory: [{ key: "42", type: "movie" }] } }),
        } as Response;
      }
      return {
        ok: true,
        json: async () => ({
          MediaContainer: url.searchParams.get("type") === "4"
            ? { Metadata: [], totalSize: 0 }
            : {
              Metadata: [{
                ratingKey: "42019",
                type: "movie",
                title: "Different Plex title",
                Media: [{ Part: [{ file: "/movies/the-library-match-for-plex.mkv" }] }],
              }],
              totalSize: 1,
            },
        }),
      } as Response;
    });
    const [match] = await resolvePlexMatchesWhenReady([{
      title: "The Library Match for Plex",
      filename: "/movies/the-library-match-for-plex.mkv",
      istv: false,
    }]);

    expect(jest.mocked(fetch).mock.calls.map(([input]) => String(input))).toEqual(expect.arrayContaining([
      expect.stringContaining("/library/sections"),
      expect.stringContaining("/library/sections/42/all"),
    ]));
    expect(match).toMatchObject({ matched: true, nameOnly: false, ratingKey: "42019" });
  });

  it("applies a changed refresh interval to an already-warm index", async () => {
    const base = "http://plex-refresh.example";
    const graphqlUrl = "http://settings.example/graphql";
    jest.replaceProperty(process, "env", {
      ...process.env, PLEX_URL: base, PLEX_TOKEN: "test-token", GRAPHQL_URL: graphqlUrl, JWT_SECRET: "test-secret",
    });
    const time = Date.now();
    const now = jest.spyOn(Date, "now").mockReturnValue(time);
    let minutes = 5;
    const fetchMock = jest.fn(async (input: RequestInfo | URL) => {
      if (String(input) === graphqlUrl) return { ok: true, json: async () => ({ data: { plexIndexRefreshMinutes: minutes } }) };
      return { ok: true, json: async () => ({ MediaContainer: { Directory: [] } }) };
    });
    Object.defineProperty(globalThis, "fetch", { configurable: true, writable: true, value: fetchMock });
    const sectionRequests = () => fetchMock.mock.calls.filter(([input]) => String(input) === `${base}/library/sections`).length;
    const flushBackgroundRequests = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
    const candidates = [{ title: "A movie" }];
    await resolvePlexMatchesWhenReady(candidates);
    await flushBackgroundRequests();
    expect(sectionRequests()).toBe(1);

    now.mockReturnValue(time + 60_000);
    resolvePlexMatches(candidates);
    await flushBackgroundRequests();
    expect(sectionRequests()).toBe(1);

    minutes = 1;
    now.mockReturnValue(time + 90_000);
    resolvePlexMatches(candidates);
    await flushBackgroundRequests();
    expect(sectionRequests()).toBe(2);

    now.mockReturnValue(time + 149_999);
    resolvePlexMatches(candidates);
    await flushBackgroundRequests();
    expect(sectionRequests()).toBe(2);

    now.mockReturnValue(time + 150_000);
    resolvePlexMatches(candidates);
    await flushBackgroundRequests();
    expect(sectionRequests()).toBe(3);
  });

  it("forces an immediate Plex index refresh despite the background retry cooldown", async () => {
    const base = "http://plex-manual-refresh.example";
    jest.replaceProperty(process, "env", { ...process.env, PLEX_URL: base, PLEX_TOKEN: "test-token" });
    const fetchMock = jest.fn()
      .mockRejectedValueOnce(new Error("Plex is temporarily unavailable"))
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ MediaContainer: { Directory: [] } }),
      } as Response);
    Object.defineProperty(globalThis, "fetch", { configurable: true, writable: true, value: fetchMock });

    await expect(refreshPlexIndexNow()).resolves.toBe(false);
    await expect(refreshPlexIndexNow()).resolves.toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[1]?.[0])).toBe(`${base}/library/sections`);
  });

  it("blocks a manual refresh while a timer refresh is running", async () => {
    const base = `http://plex-timer-lock-${Date.now()}.example`;
    const graphqlUrl = `http://settings-${Date.now()}.example/graphql`;
    jest.replaceProperty(process, "env", {
      ...process.env, PLEX_URL: base, PLEX_TOKEN: "test-token", GRAPHQL_URL: graphqlUrl, JWT_SECRET: "test-secret",
    });
    const time = Date.now();
    const now = jest.spyOn(Date, "now").mockReturnValue(time);
    let sectionsCalls = 0;
    let finishTimerRefresh: ((response: Response) => void) | undefined;
    const fetchMock = jest.fn((input: RequestInfo | URL) => {
      if (String(input) === graphqlUrl) {
        return Promise.resolve({ ok: true, json: async () => ({ data: { plexIndexRefreshMinutes: 1 } }) } as Response);
      }
      if (String(input) === `${base}/library/sections`) {
        sectionsCalls += 1;
        if (sectionsCalls === 2) {
          return new Promise<Response>((resolve) => { finishTimerRefresh = resolve; });
        }
      }
      return Promise.resolve({ ok: true, json: async () => ({ MediaContainer: { Directory: [] } }) } as Response);
    });
    Object.defineProperty(globalThis, "fetch", { configurable: true, writable: true, value: fetchMock });

    await resolvePlexMatchesWhenReady([{ title: "Timer lock fixture" }]);
    now.mockReturnValue(time + 60_000);
    resolvePlexMatches([{ title: "Timer lock fixture" }]);
    await new Promise<void>((resolve) => setTimeout(resolve, 0));

    expect(getPlexIndexRefreshStatus()).toMatchObject({ state: "refreshing", trigger: "timer" });
    await expect(refreshPlexIndexNow()).resolves.toBe(false);
    expect(sectionsCalls).toBe(2);
    finishTimerRefresh?.({ ok: true, json: async () => ({ MediaContainer: { Directory: [] } }) } as Response);
  });
});
