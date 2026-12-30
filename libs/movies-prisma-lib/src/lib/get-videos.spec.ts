import { prisma } from "../prismaclient";
import { getVideoSuggestions, getVideos, rankVideoSuggestions, rankVideosBySearch } from "./get-videos";

function getAndClausesFromCall(spy: jest.SpyInstance, callIndex: number) {
  const where = spy.mock.calls[callIndex]?.[0]?.where as { AND?: unknown } | undefined;
  expect(Array.isArray(where?.AND)).toBe(true);
  return where!.AND as Array<unknown>;
}

describe("getVideos", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("should return all videos when no args are set", async () => {
    const result = await getVideos({}, undefined);
    expect(Array.isArray(result.videos)).toBe(true);
    expect(typeof result.totalCount).toBe("number");
  });

  it("should filter by title", async () => {
    const args = { title: "Grasgeflüster" };
    const result = await getVideos(args, undefined);
    expect(result.videos.some(v => v.title?.includes("Grasgeflüster"))).toBe(true);
  });

  it("ranks exact and partial title matches ahead of subtitle-only matches", () => {
    const videos = rankVideosBySearch([
      { id: 5, title: "The Best Movie", subtitle: "" },
      { id: 4, title: "Alphabet", subtitle: "The best result" },
      { id: 3, title: "Best Years", subtitle: "" },
      { id: 2, title: "A Best Picture", subtitle: "" },
      { id: 1, title: "BEST", subtitle: "" },
    ] as any, "best");

    expect(videos.map(video => video.id)).toEqual([1, 3, 2, 5, 4]);
  });

  it("ranks autocomplete candidates by title before subtitle and disk ID matches", () => {
    const videos = rankVideoSuggestions([
      { id: 5, title: "Else", subtitle: "Matrix", diskid: "R01F2" },
      { id: 4, title: "Else", subtitle: "", diskid: "matrix-shelf" },
      { id: 3, title: "The Matrix Reloaded", subtitle: "", diskid: "R01F3" },
      { id: 2, title: "Matrix Revolutions", subtitle: "", diskid: "R01F4" },
      { id: 1, title: "Matrix", subtitle: "", diskid: "R01F1" },
    ] as any, "matrix");

    expect(videos.map(video => video.id)).toEqual([1, 2, 3, 5, 4]);
  });

  it("applies collection filters and caps autocomplete suggestions", async () => {
    const findManySpy = jest.spyOn(prisma.videodb_videodata, "findMany").mockResolvedValue(
      Array.from({ length: 9 }, (_, index) => ({
        id: index + 1,
        title: `Matrix ${index + 1}`,
        subtitle: null,
        diskid: `R01F${index + 1}`,
      })) as any,
    );

    const suggestions = await getVideoSuggestions({
      deleteMode: "ONLY_DELETED",
      mediaType: ["DVD"],
      genreIds: [1],
    }, "matrix");

    expect(suggestions).toHaveLength(8);
    expect(findManySpy).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        AND: expect.arrayContaining([
          { owner_id: { equals: 999 } },
          { videodb_mediatypes: { name: { in: ["DVD"] } } },
          expect.objectContaining({ OR: expect.any(Array) }),
        ]),
      }),
    }));
  });

  it("keeps alphabetical ordering and uses ids as a stable tie-breaker", () => {
    const videos = rankVideosBySearch([
      { id: 4, title: "Best Z", subtitle: "" },
      { id: 3, title: "best A", subtitle: "" },
      { id: 2, title: "Best A", subtitle: "" },
    ] as any, "best");

    expect(videos.map(video => video.id)).toEqual([2, 3, 4]);
  });

  it("applies pagination after title-match ranking", async () => {
    jest.spyOn(prisma.videodb_videodata, "count").mockResolvedValue(4);
    const findManySpy = jest.spyOn(prisma.videodb_videodata, "findMany").mockResolvedValue([
      { id: 4, title: "A Best Picture", subtitle: "" },
      { id: 3, title: "Best Years", subtitle: "" },
      { id: 2, title: "Best", subtitle: "" },
      { id: 1, title: "Alphabet", subtitle: "The best result" },
    ] as any);

    const result = await getVideos({ title: "best", skip: 1, take: 2 }, undefined);

    expect(result.videos.map(video => video.id)).toEqual([3, 4]);
    expect(findManySpy).toHaveBeenCalledWith(expect.objectContaining({
      take: undefined,
      skip: undefined,
    }));
  });

  it("uses the movie id as a stable tie-breaker for paginated results", async () => {
    jest.spyOn(prisma.videodb_videodata, "count").mockResolvedValue(2);
    const findManySpy = jest.spyOn(prisma.videodb_videodata, "findMany").mockResolvedValue([
      { id: 10, title: "Same title" },
      { id: 11, title: "Same title" },
    ] as any);

    await getVideos({ take: 1, skip: 0 }, undefined);

    expect(findManySpy).toHaveBeenCalledWith(expect.objectContaining({
      take: 1,
      skip: 0,
      orderBy: [{ title: "asc" }, { id: "asc" }],
    }));
  });

  it("ranks the exact title Es before non-exact matches", async () => {
    const result = await getVideos({ title: "Es" }, undefined);

    expect(result.videos[0]?.title).toBe("Es");
  });

  it.each([
    "Die Zeit, die man Leben nennt",
    "Paris, Paris",
  ])("should find a title containing commas: %s", async (title) => {
    const result = await getVideos({ title }, undefined);

    expect(result.videos.some(video => video.title === title)).toBe(true);
  });

  it("keeps comma-containing searches as a contiguous phrase", async () => {
    const result = await getVideos({ title: "Die Zeit, die" }, undefined);

    expect(result.videos.some(video => video.title === "Die Zeit, die man Leben nennt")).toBe(true);
    expect(result.videos.some(video => video.title === "Wettlauf gegen die Zeit")).toBe(false);
  });

  it("should filter by id", async () => {
    const args = { ids: ["253"] };
    const result = await getVideos(args, undefined);
    expect(result.videos.every(v => v.id === 253)).toBe(true);
  });

  it("should filter by diskid", async () => {
    const args = { diskid: "R18F5" };
    const result = await getVideos(args, undefined);
    expect(result.videos.every(v => v.diskid?.startsWith("R18F5"))).toBe(true);
  });

  it("should filter by genre ID", async () => {
    const args = { genreIds: [4] };
    const result = await getVideos(args, undefined);
    expect(result.videos.some(v =>
      v.videodb_videogenre?.some(g => g.genre.name === "Comedy")
    )).toBe(true);
  });

  it("filters by multiple local genre IDs with match-any semantics", async () => {
    const genreIds = [1, 4];
    const result = await getVideos({ genreIds }, undefined);
    expect(result.videos.length).toBeGreaterThan(0);
    expect(result.videos.every((video) =>
      video.videodb_videogenre?.some(({ genre }) => ["Action", "Comedy"].includes(genre.name)),
    )).toBe(true);
  });

  it("should filter by mediaType", async () => {
    const args = { mediaType: ["DVD"] };
    const result = await getVideos(args, undefined);
    expect(result.videos.every(v => v.videodb_mediatypes?.name === "DVD")).toBe(true);
  });

  it("should filter by ownerid", async () => {
    const args = { ownerid: "1" };
    const result = await getVideos(args, undefined);
    expect(result.videos.every(v => v.owner_id === 1)).toBe(true);
  });

  it("should filter by deleteMode ONLY_DELETED", async () => {
    const args = { deleteMode: "ONLY_DELETED" };
    const result = await getVideos(args, undefined);
    expect(result.videos.every(v => v.owner_id === 999)).toBe(true);
  });

  it("should filter by deleteMode EXCLUDE_DELETED", async () => {
    const args = { deleteMode: "EXCLUDE_DELETED" };
    const result = await getVideos(args, undefined);
    expect(result.videos.every(v => v.owner_id !== 999)).toBe(true);
  });

  it("should filter by tvSeriesMode ONLY_TVSERIES", async () => {
    const args = { tvSeriesMode: "ONLY_TVSERIES" };
    const result = await getVideos(args, undefined);
    expect(result.videos.every(v => v.istv === 1)).toBe(true);
  });

  it("should filter by tvSeriesMode EXCLUDE_TVSERIES", async () => {
    const args = { tvSeriesMode: "EXCLUDE_TVSERIES" };
    const result = await getVideos(args, undefined);
    expect(result.videos.every(v => v.istv === 0)).toBe(true);
  });

  it("should filter by filterFavorites", async () => {
    const args = { filterFavorites: true, userName: "testuser" };
    const result = await getVideos(args, undefined);
    expect(result.videos.every(v =>
      v.userMovieSettings?.some(s => s.asp_username === "testuser" && s.is_favorite)
    )).toBe(true);
  });

  it("should filter by filterFlagged", async () => {
    const args = { filterFlagged: true, userName: "testuser" };
    const result = await getVideos(args, undefined);
    expect(result.videos.every(v =>
      v.userMovieSettings?.some(s => s.asp_username === "testuser" && s.watchagain)
    )).toBe(true);
  });

  it("should throw if filterFavorites or filterFlagged is set without userName", async () => {
    await expect(getVideos({ filterFavorites: true }, undefined)).rejects.toThrow();
    await expect(getVideos({ filterFlagged: true }, undefined)).rejects.toThrow();
  });

  it("should respect take and skip", async () => {
    const args = { take: 2, skip: 1 };
    const result = await getVideos(args, undefined);
    expect(result.videos.length).toBeLessThanOrEqual(2);
  });

  it("should include plot and userMovieSettings if requested", async () => {
    const args = { queryPlot: true, queryUserSettings: true };
    const result = await getVideos(args, undefined);
    expect(result.videos.length).toBeGreaterThan(0);
    expect(result.videos[0]).toHaveProperty("plot");
    expect(result.videos[0]).toHaveProperty("userMovieSettings");
  });

  it("should exclude recent random ids when enough candidates remain", async () => {
    const findManySpy = jest.spyOn(prisma.videodb_videodata, "findMany");

    findManySpy
      .mockResolvedValueOnce([{ id: 3 }, { id: 4 }] as any)
      .mockResolvedValueOnce([
        { id: 3, title: "Movie 3" },
        { id: 4, title: "Movie 4" },
      ] as any);

    jest.spyOn(Math, "random")
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0);

    const result = await getVideos({
      randomOrder: true,
      excludedIds: ["1", "2"],
      take: 2,
    }, undefined);

    expect(result.totalCount).toBe(2);
    expect(result.videos.map(video => video.id)).toEqual([4, 3]);
    expect(getAndClausesFromCall(findManySpy, 0)[2]).toEqual({
      id: { notIn: [1, 2] },
    });
  });

  it("should trim the oldest excluded ids until enough random candidates remain", async () => {
    const findManySpy = jest.spyOn(prisma.videodb_videodata, "findMany");

    findManySpy
      .mockResolvedValueOnce([{ id: 4 }] as any)
      .mockResolvedValueOnce([{ id: 1 }, { id: 4 }] as any)
      .mockResolvedValueOnce([
        { id: 1, title: "Movie 1" },
        { id: 4, title: "Movie 4" },
      ] as any);

    jest.spyOn(Math, "random")
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0);

    const result = await getVideos({
      randomOrder: true,
      excludedIds: ["1", "2", "3"],
      take: 2,
    }, undefined);

    expect(getAndClausesFromCall(findManySpy, 0)[2]).toEqual({
      id: { notIn: [1, 2, 3] },
    });
    expect(getAndClausesFromCall(findManySpy, 1)[2]).toEqual({
      id: { notIn: [2, 3] },
    });
    expect(result.videos.map(video => video.id).sort()).toEqual([1, 4]);
  });

  it("should preserve sampled random order instead of sorting alphabetically", async () => {
    jest.spyOn(prisma.videodb_videodata, "findMany")
      .mockResolvedValueOnce([{ id: 1 }, { id: 2 }, { id: 3 }] as any)
      .mockResolvedValueOnce([
        { id: 1, title: "Alpha" },
        { id: 2, title: "Bravo" },
        { id: 3, title: "Charlie" },
      ] as any);

    jest.spyOn(Math, "random")
      .mockReturnValueOnce(0.5)
      .mockReturnValueOnce(0);

    const result = await getVideos({
      randomOrder: true,
      take: 3,
    }, undefined);

    expect(result.videos.map(video => video.id)).toEqual([3, 1, 2]);
  });
});
