import { act, renderHook } from "@testing-library/react";
import { getMovies } from "../app/services/actions";
import { downloadMoviesCsv, moviesToCsv } from "../lib/movies-csv";
import { useMovieSearch } from "./useMovieSearch";

jest.mock("../app/services/actions", () => ({
  getMovies: jest.fn(),
  getMovieSuggestions: jest.fn(),
}));

jest.mock("../lib/movies-csv", () => ({
  downloadMoviesCsv: jest.fn(),
  moviesToCsv: jest.fn(() => "csv-content"),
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

  it("exports every page using the current query and active filters", async () => {
    const getMoviesMock = getMovies as jest.MockedFunction<typeof getMovies>;
    getMoviesMock.mockResolvedValue({
      videos: { videos: [], requestMeta: { totalCount: 0 } },
    } as any);

    const { result } = renderHook(() => useMovieSearch({
      session: { userName: "jan" },
      availableMediaTypes: [{ value: "dvd", label: "DVD" }],
      availableGenres: [{ value: "action", label: "Action" }],
    }));

    act(() => {
      result.current.setSearchText("Matrix");
      result.current.setFilters({
        ...result.current.filters,
        deleteMode: "EXCLUDE_DELETED",
        filterForFavorites: true,
        filterForMediaTypes: ["dvd"],
        filterForGenres: ["action"],
      });
    });

    getMoviesMock
      .mockResolvedValueOnce({
        videos: { videos: [movie("1"), movie("2")], requestMeta: { totalCount: 3 } },
      } as any)
      .mockResolvedValueOnce({
        videos: { videos: [movie("3")], requestMeta: { totalCount: 3 } },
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
      ["Action"],
      [],
      "jan",
      100,
      0,
    ]);
    expect(exportCalls[1]).toEqual([
      "Matrix",
      "EXCLUDE_DELETED",
      "INCLUDE_TVSERIES",
      true,
      false,
      false,
      ["DVD"],
      ["Action"],
      [],
      "jan",
      100,
      2,
    ]);
    expect(moviesToCsv).toHaveBeenCalledWith([movie("1"), movie("2"), movie("3")]);
    expect(downloadMoviesCsv).toHaveBeenCalledWith("csv-content");
    expect(result.current.exporting).toBe(false);
  });
});
