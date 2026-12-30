import { getTmdbMovieMetadata, getTmdbMovieMetadataResult, searchTmdbMovies } from "./tmdbMetadata";

const fetchMock = jest.fn();

describe("tmdbMetadata actions", () => {
  const originalToken = process.env.TMDB_READ_ACCESS_TOKEN;
  const originalLanguage = process.env.TMDB_LANGUAGE;
  const originalImageSize = process.env.TMDB_IMAGE_SIZE;
  const originalCoverImageSize = process.env.TMDB_COVER_IMAGE_SIZE;
  const originalBackgroundImageSize = process.env.TMDB_BACKGROUND_IMAGE_SIZE;

  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
    process.env.TMDB_READ_ACCESS_TOKEN = "token";
    process.env.TMDB_LANGUAGE = "de-DE";
    process.env.TMDB_COVER_IMAGE_SIZE = "w342";
    process.env.TMDB_BACKGROUND_IMAGE_SIZE = "w1280";
    delete process.env.TMDB_IMAGE_SIZE;
  });

  afterEach(() => {
    if (originalToken === undefined) delete process.env.TMDB_READ_ACCESS_TOKEN;
    else process.env.TMDB_READ_ACCESS_TOKEN = originalToken;

    if (originalLanguage === undefined) delete process.env.TMDB_LANGUAGE;
    else process.env.TMDB_LANGUAGE = originalLanguage;

    if (originalImageSize === undefined) delete process.env.TMDB_IMAGE_SIZE;
    else process.env.TMDB_IMAGE_SIZE = originalImageSize;

    if (originalCoverImageSize === undefined) delete process.env.TMDB_COVER_IMAGE_SIZE;
    else process.env.TMDB_COVER_IMAGE_SIZE = originalCoverImageSize;

    if (originalBackgroundImageSize === undefined) delete process.env.TMDB_BACKGROUND_IMAGE_SIZE;
    else process.env.TMDB_BACKGROUND_IMAGE_SIZE = originalBackgroundImageSize;
  });

  it("searches TMDB movies with bearer auth and configured language", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        results: [
          {
            id: 603,
            title: "Matrix",
            original_title: "The Matrix",
            overview: "Overview",
            release_date: "1999-03-31",
            poster_path: "/poster.jpg",
          },
        ],
      }),
    });

    const result = await searchTmdbMovies({ query: "matrix", year: 1999 });

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain("/search/movie");
    expect(String(url)).toContain("query=matrix");
    expect(String(url)).toContain("year=1999");
    expect(String(url)).toContain("language=de-DE");
    expect(init.headers.Authorization).toBe("Bearer token");
    expect(result).toEqual([
      {
        id: 603,
        mediaKind: "movie",
        title: "Matrix",
        originalTitle: "The Matrix",
        overview: "Overview",
        releaseDate: "1999-03-31",
        posterUrl: "https://image.tmdb.org/t/p/w342/poster.jpg",
      },
    ]);
  });

  it("searches TMDB TV series and normalizes TV search fields", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        results: [
          {
            id: 1399,
            name: "Game of Thrones",
            original_name: "Game of Thrones",
            overview: "Overview",
            first_air_date: "2011-04-17",
            poster_path: "/poster.jpg",
          },
        ],
      }),
    });

    const result = await searchTmdbMovies({ query: "game", mediaKind: "tv" });

    const [url] = fetchMock.mock.calls[0];
    expect(String(url)).toContain("/search/tv");
    expect(result).toEqual([
      {
        id: 1399,
        mediaKind: "tv",
        title: "Game of Thrones",
        originalTitle: "Game of Thrones",
        overview: "Overview",
        releaseDate: "2011-04-17",
        posterUrl: "https://image.tmdb.org/t/p/w342/poster.jpg",
      },
    ]);
  });

  it("normalizes movie details with credits and external ids", async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          id: 603,
          title: "Matrix",
          original_title: "The Matrix",
          overview: "Overview",
          release_date: "1999-03-31",
          runtime: 136,
          vote_average: 8.2,
          poster_path: "/poster.jpg",
          backdrop_path: "/backdrop.jpg",
          genres: [{ id: 28, name: "Action" }],
          production_countries: [{ name: "United States of America" }],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          crew: [
            { job: "Writer", name: "Writer" },
            { job: "Director", name: "Director" },
          ],
          cast: [
            { id: 2, name: "Second", character: "Second Role", order: 1 },
            { id: 1, name: "First", character: "First Role", order: 0 },
          ],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ imdb_id: "tt0133093" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          backdrops: [
            {
              file_path: "/backdrop-alt.jpg",
              width: 1280,
              height: 720,
              vote_average: 5.4,
              vote_count: 20,
              iso_639_1: "en",
            },
            {
              file_path: "/backdrop.jpg",
              width: 1280,
              height: 720,
              vote_average: 5.6,
              vote_count: 40,
              iso_639_1: "en",
            },
          ],
        }),
      });

    const result = await getTmdbMovieMetadata(603);

    const [detailsUrl] = fetchMock.mock.calls[0];
    const [creditsUrl] = fetchMock.mock.calls[1];
    const [externalIdsUrl] = fetchMock.mock.calls[2];
    const [imagesUrl] = fetchMock.mock.calls[3];
    expect(String(detailsUrl)).toContain("/movie/603");
    expect(String(creditsUrl)).toContain("/movie/603/credits");
    expect(String(externalIdsUrl)).toContain("/movie/603/external_ids");
    expect(String(imagesUrl)).toContain("/movie/603/images");
    expect(result).toEqual({
      id: 603,
      mediaKind: "movie",
      title: "Matrix",
      originalTitle: "The Matrix",
      overview: "Overview",
      releaseDate: "1999-03-31",
      runtime: 136,
      voteAverage: 8.2,
      posterUrl: "https://image.tmdb.org/t/p/w342/poster.jpg",
      backdropUrl: "https://image.tmdb.org/t/p/w1280/backdrop.jpg",
      backdropCandidates: [
        {
          filePath: "/backdrop.jpg",
          url: "https://image.tmdb.org/t/p/w1280/backdrop.jpg",
          width: 1280,
          height: 720,
          voteAverage: 5.6,
          voteCount: 40,
          iso639_1: "en",
          isPrimary: true,
        },
        {
          filePath: "/backdrop-alt.jpg",
          url: "https://image.tmdb.org/t/p/w1280/backdrop-alt.jpg",
          width: 1280,
          height: 720,
          voteAverage: 5.4,
          voteCount: 20,
          iso639_1: "en",
          isPrimary: false,
        },
      ],
      imdbId: "tt0133093",
      genres: ["Action"],
      tmdbGenreIds: [28],
      productionCountries: ["United States of America"],
      directors: ["Director"],
      cast: [
        { id: 1, name: "First", character: "First Role" },
        { id: 2, name: "Second", character: "Second Role" },
      ],
      language: "de-DE",
    });
  });

  it("returns main movie details when credits and external ids fail", async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          id: 603,
          title: "Matrix",
          original_title: "The Matrix",
          overview: "Overview",
          release_date: "1999-03-31",
        }),
      })
      .mockResolvedValue({
        ok: false,
        json: async () => ({ status_message: "Not found." }),
      });

    const result = await getTmdbMovieMetadata(603);

    expect(result).toEqual(
      expect.objectContaining({
        id: 603,
        title: "Matrix",
        imdbId: null,
        backdropCandidates: [],
        directors: [],
        cast: [],
      })
    );
  });

  it("normalizes TV details with creator, episode runtime, credits, and external ids", async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          id: 1399,
          name: "Game of Thrones",
          original_name: "Game of Thrones",
          overview: "Overview",
          first_air_date: "2011-04-17",
          episode_run_time: [60],
          vote_average: 8.5,
          poster_path: "/poster.jpg",
          backdrop_path: "/backdrop.jpg",
          genres: [{ id: 18, name: "Drama" }],
          production_countries: [{ name: "United States of America" }],
          created_by: [{ name: "David Benioff" }, { name: "D. B. Weiss" }],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          cast: [
            { id: 2, name: "Second", character: "Second Role", order: 1 },
            { id: 1, name: "First", character: "First Role", order: 0 },
          ],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ imdb_id: "tt0944947" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          backdrops: [
            {
              file_path: "/backdrop.jpg",
              width: 1280,
              height: 720,
              vote_average: 5.6,
              vote_count: 40,
              iso_639_1: "en",
            },
          ],
        }),
      });

    const result = await getTmdbMovieMetadata(1399, "tv");

    const [detailsUrl] = fetchMock.mock.calls[0];
    const [creditsUrl] = fetchMock.mock.calls[1];
    const [externalIdsUrl] = fetchMock.mock.calls[2];
    const [imagesUrl] = fetchMock.mock.calls[3];
    expect(String(detailsUrl)).toContain("/tv/1399");
    expect(String(creditsUrl)).toContain("/tv/1399/credits");
    expect(String(externalIdsUrl)).toContain("/tv/1399/external_ids");
    expect(String(imagesUrl)).toContain("/tv/1399/images");
    expect(result).toEqual({
      id: 1399,
      mediaKind: "tv",
      title: "Game of Thrones",
      originalTitle: "Game of Thrones",
      overview: "Overview",
      releaseDate: "2011-04-17",
      runtime: 60,
      voteAverage: 8.5,
      posterUrl: "https://image.tmdb.org/t/p/w342/poster.jpg",
      backdropUrl: "https://image.tmdb.org/t/p/w1280/backdrop.jpg",
      backdropCandidates: [
        {
          filePath: "/backdrop.jpg",
          url: "https://image.tmdb.org/t/p/w1280/backdrop.jpg",
          width: 1280,
          height: 720,
          voteAverage: 5.6,
          voteCount: 40,
          iso639_1: "en",
          isPrimary: true,
        },
      ],
      imdbId: "tt0944947",
      genres: ["Drama"],
      tmdbGenreIds: [18],
      productionCountries: ["United States of America"],
      directors: ["David Benioff", "D. B. Weiss"],
      cast: [
        { id: 1, name: "First", character: "First Role" },
        { id: 2, name: "Second", character: "Second Role" },
      ],
      language: "de-DE",
    });
  });

  it("returns a typed error result when main details fail", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 404,
      json: async () => ({ status_message: "Invalid id." }),
    });

    await expect(getTmdbMovieMetadataResult(603)).resolves.toEqual({
      error: "TMDB request failed with status 404. Invalid id.",
    });
  });

  it("throws a clear error when the TMDB token is missing", async () => {
    delete process.env.TMDB_READ_ACCESS_TOKEN;

    await expect(searchTmdbMovies({ query: "matrix" })).rejects.toThrow(
      "TMDB_READ_ACCESS_TOKEN is not configured."
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("creates a primary backdrop candidate from the details backdrop when the images call has no backdrops", async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          id: 603,
          title: "Matrix",
          original_title: "The Matrix",
          overview: "Overview",
          release_date: "1999-03-31",
          poster_path: "/poster.jpg",
          backdrop_path: "/backdrop.jpg",
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ crew: [], cast: [] }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ imdb_id: null }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ backdrops: [] }),
      });

    const result = await getTmdbMovieMetadata(603);

    expect(result.backdropCandidates).toEqual([
      {
        filePath: "/backdrop.jpg",
        url: "https://image.tmdb.org/t/p/w1280/backdrop.jpg",
        width: null,
        height: null,
        voteAverage: null,
        voteCount: null,
        iso639_1: null,
        isPrimary: true,
      },
    ]);
  });
});
