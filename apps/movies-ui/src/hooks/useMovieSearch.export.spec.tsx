import { act, renderHook } from "@testing-library/react";
import { getMovies } from "../app/services/actions";
import { downloadMoviesCsv } from "../lib/movies-csv";
import { useMovieSearch } from "./useMovieSearch";

jest.mock("../app/services/actions", () => ({
  getMovies: jest.fn(),
  getMovieSuggestions: jest.fn(),
  getUserSearchPreferences: jest.fn().mockResolvedValue(undefined),
  saveUserSearchPreferences: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("../lib/movies-csv", () => ({
  ...jest.requireActual("../lib/movies-csv"),
  downloadMoviesCsv: jest.fn(),
}));

const movie = (id: string) => ({
  id,
  title: `Movie ${id}`,
  subtitle: `Subtitle ${id}`,
  diskid: `R01F${id}`,
  genres: [],
  mediaType: "DVD",
  ownerid: 1,
  istv: false,
  runtime: null,
  rating: null,
  plot: "",
});

describe("useMovieSearch export", () => {
  beforeEach(() => {
    localStorage.clear();
    jest.clearAllMocks();
  });

  it("exports all 101 matching movies across pages exactly once", async () => {
    const getMoviesMock = getMovies as jest.MockedFunction<typeof getMovies>;
    const allMovies = Array.from({ length: 101 }, (_, index) => ({
      ...movie(String(index + 1)),
      title: "Same title",
    }));
    getMoviesMock.mockResolvedValue({
      videos: { videos: [], requestMeta: { totalCount: 0 } },
    } as any);

    const { result } = renderHook(() => useMovieSearch({
      session: { userName: "jan" },
      availableMediaTypes: [{ value: "dvd", label: "DVD" }],
      availableGenres: [{ value: "4", label: "Comedy" }],
    }));

    act(() => {
      result.current.setSearchText("Matrix");
      result.current.setFilters({
        ...result.current.filters,
        deleteMode: "EXCLUDE_DELETED",
        filterForFavorites: true,
        filterForMediaTypes: ["dvd"],
        filterForGenres: ["4"],
      });
    });

    getMoviesMock
      .mockResolvedValueOnce({
        videos: { videos: allMovies.slice(0, 100), requestMeta: { totalCount: 101 } },
      } as any)
      .mockResolvedValueOnce({
        videos: { videos: allMovies.slice(100), requestMeta: { totalCount: 101 } },
      } as any);

    act(() => result.current.setSearchText("unsent draft"));

    await act(async () => {
      await result.current.handleExport();
    });

    const exportCalls = getMoviesMock.mock.calls.slice(-2);
    expect(exportCalls[0]).toEqual([
      "Matrix",
      "EXCLUDE_DELETED",
      "INCLUDE_TVSERIES",
      true,
      false,
      false,
      ["DVD"],
      [],
      "jan",
      100,
      0,
      [4],
      false,
    ]);
    expect(exportCalls[1]).toEqual([
      "Matrix",
      "EXCLUDE_DELETED",
      "INCLUDE_TVSERIES",
      true,
      false,
      false,
      ["DVD"],
      [],
      "jan",
      100,
      100,
      [4],
      false,
    ]);
    expect(downloadMoviesCsv).toHaveBeenCalledTimes(1);
    const csv = (downloadMoviesCsv as jest.Mock).mock.calls[0][0] as string;
    const rows = csv.split("\r\n");
    expect(rows).toHaveLength(102);
    const diskIds = rows.slice(1).map((row) => row.split(",")[2].replace(/"/g, ""));
    expect(new Set(diskIds).size).toBe(101);
    expect(diskIds).toContain("R01F1");
    expect(diskIds).toContain("R01F101");
    expect(result.current.exporting).toBe(false);
  });

  it("exports unmatched Plex results without duplicating database matches", async () => {
    const getMoviesMock = getMovies as jest.MockedFunction<typeof getMovies>;
    const databaseMovies = [movie("1"), movie("2")];
    getMoviesMock.mockResolvedValue({
      videos: { videos: databaseMovies, requestMeta: { totalCount: 2 } },
    } as any);
    (global as any).fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        configured: true,
        results: [
          {
            id: "plex-match",
            title: "Movie 1",
            kind: "Movie",
            plot: "",
            genres: [],
            matchedDatabaseMovie: { id: "1", nameOnly: false },
            hasPoster: false,
          },
          {
            id: "plex-only",
            title: "Plex Only Movie",
            kind: "Movie",
            plot: "",
            genres: [],
            matchedDatabaseMovie: undefined,
            hasPoster: false,
          },
        ],
      }),
    } as Response);

    const { result } = renderHook(() => useMovieSearch({
      session: { userName: "jan" },
      availableMediaTypes: [],
      availableGenres: [],
      plexAvailable: true,
    }));

    act(() => {
      result.current.setFilters({ ...result.current.filters, includePlex: true });
      result.current.setSearchText("Movie");
    });
    await act(async () => {
      await result.current.handleSearchSubmit({ preventDefault: jest.fn() } as any);
    });
    await act(async () => {
      await result.current.handleExport();
    });

    const csv = (downloadMoviesCsv as jest.Mock).mock.calls[0][0] as string;
    expect(csv.split("\r\n")).toEqual([
      "\"title\",\"subtitle\",\"diskid\"",
      "\"Movie 1\",\"Subtitle 1\",\"R01F1\"",
      "\"Movie 2\",\"Subtitle 2\",\"R01F2\"",
      "\"Plex Only Movie\",\"\",\"\"",
    ]);
  });
});
