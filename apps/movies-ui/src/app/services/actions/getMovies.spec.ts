import { getClient } from "../../../lib/apollocient";
import { getMovies, getPlexDatabaseMatches } from "./getMovies";

jest.mock("../../../lib/apollocient", () => ({
  getClient: jest.fn(),
}));

describe("getMovies", () => {
  const getClientMock = getClient as jest.MockedFunction<typeof getClient>;

  afterEach(() => {
    jest.clearAllMocks();
  });

  it("should forward excluded ids and bypass cache for random searches", async () => {
    const query = jest.fn().mockResolvedValue({
      data: {
        videos: {
          videos: [],
          requestMeta: { totalCount: 0 },
        },
      },
    });

    getClientMock.mockReturnValue({ query } as any);

    await getMovies(
      "",
      "EXCLUDE_DELETED",
      "INCLUDE_TVSERIES",
      false,
      false,
      true,
      [],
      ["11", "12"],
      "jan",
      10,
      0,
      [3, 8],
    );

    expect(query).toHaveBeenCalledWith(expect.objectContaining({
      variables: expect.objectContaining({
        excludedIds: ["11", "12"],
        genreIds: [3, 8],
      }),
      fetchPolicy: "no-cache",
    }));
  });

  it("paginates lean DB rows until a Plex hit is accounted for", async () => {
    const query = jest.fn()
      .mockResolvedValueOnce({ data: { videos: { videos: Array.from({ length: 100 }, (_, index) => ({
        id: String(index + 1), title: `Movie ${index + 1}`, filename: null, imdbID: null, istv: false,
      })), requestMeta: { totalCount: 101 } } } })
      .mockResolvedValueOnce({ data: { videos: { videos: [{ id: "101", title: "Later page movie", filename: null, imdbID: null, istv: false }], requestMeta: { totalCount: 101 } } } });
    getClientMock.mockReturnValue({ query } as any);

    const matches = await getPlexDatabaseMatches(
      "Later page", "INCLUDE_DELETED", "INCLUDE_TVSERIES", false, false, [], "jan", [],
      [{ plexId: "plex-1", item: { type: "movie", title: "Later page movie", ratingKey: "plex-1" }, paths: [] }],
    );

    expect(matches.get("plex-1")).toEqual({ id: "101", nameOnly: true });
    expect(query).toHaveBeenNthCalledWith(2, expect.objectContaining({
      variables: expect.objectContaining({ skip: 100, take: 100 }),
    }));
  });
});
