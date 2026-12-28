import { act, renderHook, waitFor } from "@testing-library/react";
import { getMovieSuggestions, getMovies, getUserSearchPreferences, saveUserSearchPreferences } from "../app/services/actions";
import { moviesSearchInitialFilters } from "../interfaces";
import { useMovieSearch } from "./useMovieSearch";

jest.mock("../app/services/actions", () => ({
  getMovies: jest.fn(),
  getMovieSuggestions: jest.fn(),
  getUserSearchPreferences: jest.fn(),
  saveUserSearchPreferences: jest.fn(),
}));

const getMoviesMock = getMovies as jest.MockedFunction<typeof getMovies>;
const getMovieSuggestionsMock = getMovieSuggestions as jest.MockedFunction<typeof getMovieSuggestions>;
const getUserSearchPreferencesMock = getUserSearchPreferences as jest.MockedFunction<typeof getUserSearchPreferences>;
const saveUserSearchPreferencesMock = saveUserSearchPreferences as jest.MockedFunction<typeof saveUserSearchPreferences>;

const makeMovie = (id: string | number) => ({
  id,
  title: `Movie ${id}`,
  subtitle: "",
  genres: [],
  mediaType: "DVD",
  ownerid: 1,
  istv: false,
  runtime: null,
  rating: null,
  plot: "",
});

describe("useMovieSearch", () => {
  const session = { userName: "jan" };

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    jest.clearAllMocks();
    getUserSearchPreferencesMock.mockResolvedValue(undefined);
    saveUserSearchPreferencesMock.mockResolvedValue();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    delete (global as any).fetch;
  });

  it("enables Plex by default", async () => {
    const { result } = renderHook(() => useMovieSearch({
      session,
      availableMediaTypes: [],
      availableGenres: [],
      plexAvailable: true,
    }));

    await waitFor(() => expect(result.current.preferencesLoaded).toBe(true));
    expect(result.current.filters.includePlex).toBe(true);
  });

  it("includes optional Plex search results when the Plex filter is enabled", async () => {
    getMoviesMock.mockResolvedValue({
      videos: { videos: [makeMovie("1")], requestMeta: { totalCount: 1 } },
    } as any);
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        configured: true,
        results: [{
          id: "plex-7",
          title: "Plex Movie",
          year: 2024,
          kind: "Movie",
          plot: "A movie from Plex.",
          runtime: 110,
          rating: 8.1,
          genres: ["Drama"],
          filePaths: ["/media/Movies/Plex Movie/Plex Movie.mkv"],
          hasPoster: true,
        }],
      }),
    } as Response);
    (global as any).fetch = fetchMock;

    const { result } = renderHook(() => useMovieSearch({
      session,
      availableMediaTypes: [],
      availableGenres: [],
      plexAvailable: true,
    }));
    await waitFor(() => expect(result.current.preferencesLoaded).toBe(true));

    act(() => {
      result.current.setFilters({ ...result.current.filters, includePlex: true });
      result.current.setSearchText("Plex Movie");
    });
    await act(async () => {
      await result.current.handleSearchSubmit({ preventDefault: jest.fn() } as any);
    });

    expect(fetchMock).toHaveBeenCalledWith("/api/plex/search?q=Plex%20Movie", { cache: "no-store" });
    expect(result.current.plexResults).toEqual([
      {
        id: "plex-7",
        title: "Plex Movie",
        year: 2024,
        kind: "Movie",
        plot: "A movie from Plex.",
        runtime: 110,
        rating: 8.1,
        genres: ["Drama"],
        filePaths: ["/media/Movies/Plex Movie/Plex Movie.mkv"],
        hasPoster: true,
      },
    ]);
    expect(result.current.plexConfigured).toBe(true);
  });

  it("loads and persists filters for the active user through the preferences API", async () => {
    const storedFilters = { ...moviesSearchInitialFilters, filterForFavorites: true };
    const storedPreferences = { filters: storedFilters, autocompleteEnabled: false };
    getUserSearchPreferencesMock.mockResolvedValueOnce(JSON.stringify(storedPreferences));

    const { result } = renderHook(() => useMovieSearch({
      session,
      availableMediaTypes: [],
      availableGenres: [],
    }));

    await waitFor(() => expect(result.current.filters.filterForFavorites).toBe(true));
    expect(result.current.autocompleteEnabled).toBe(false);
    await waitFor(() => expect(saveUserSearchPreferencesMock).toHaveBeenCalledWith(
      session.userName,
      JSON.stringify(storedPreferences),
    ));
    expect(localStorage.getItem("moviesSearchState")).not.toContain("filterForFavorites");
    expect(localStorage.getItem("moviesSearchState")).not.toContain("autocompleteEnabled");
  });

  it("should persist recent random history and send it on the next random search", async () => {
    getMoviesMock
      .mockResolvedValueOnce({
        videos: {
          videos: [makeMovie("1"), makeMovie("2")],
          requestMeta: { totalCount: 2 },
        },
      } as any)
      .mockResolvedValueOnce({
        videos: {
          videos: [makeMovie("3"), makeMovie("4")],
          requestMeta: { totalCount: 2 },
        },
      } as any);

    const { result } = renderHook(() => useMovieSearch({
      session,
      availableMediaTypes: [],
      availableGenres: [],
    }));

    await act(async () => {
      await result.current.handleRandomSearchRequest({} as any);
    });

    expect(getMoviesMock.mock.calls[0][8]).toEqual([]);

    await act(async () => {
      await result.current.handleRandomSearchRequest({} as any);
    });

    expect(getMoviesMock.mock.calls[1][8]).toEqual(["1", "2"]);

    await waitFor(() => {
      const stored = JSON.parse(localStorage.getItem("moviesSearchState") ?? "{}");
      expect(stored.recentRandomMovieIds).toEqual(["1", "2", "3", "4"]);
    });
  });

  it("debounces filtered autocomplete requests until two characters are entered", async () => {
    jest.useFakeTimers();
    getMovieSuggestionsMock.mockResolvedValue([
      { id: "42", title: "Matrix", subtitle: null, diskid: "R01F1" },
    ]);

    const { result } = renderHook(() => useMovieSearch({
      session,
      availableMediaTypes: [{ value: "dvd", label: "DVD" }],
      availableGenres: [{ value: "action", label: "Action" }],
    }));

    act(() => result.current.setSearchText("m"));
    await act(async () => jest.advanceTimersByTimeAsync(250));
    expect(getMovieSuggestionsMock).not.toHaveBeenCalled();

    act(() => result.current.setFilters({
      ...result.current.filters,
      filterForFavorites: true,
      filterForMediaTypes: ["dvd"],
      filterForGenres: ["action"],
    }));
    act(() => result.current.setSearchText("ma"));
    await act(async () => jest.advanceTimersByTimeAsync(250));

    expect(getMovieSuggestionsMock).toHaveBeenCalledWith(expect.objectContaining({
      query: "ma",
      filterFavorites: true,
      mediaType: ["DVD"],
      genreName: ["Action"],
      userName: "jan",
    }));
    jest.useRealTimers();
  });

  it("adds Plex hits to fast search when Include Plex is enabled", async () => {
    getMovieSuggestionsMock.mockResolvedValue([
      {
        id: "db-1",
        title: "Club Las Piranjas",
        subtitle: null,
        diskid: "R01F1",
        filename: "V:\\Filme\\Club Las Piranjas\\Club Las Piranjas.mkv",
        istv: false,
      },
    ]);
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        configured: true,
        results: [{
          id: "plex-1",
          title: "Club Las Piranjas",
          year: 1995,
          kind: "Movie",
          plot: "",
          genres: [],
          filePaths: ["/different/location/Club Las Piranjas.mkv"],
          hasPoster: false,
        }, {
          id: "plex-2",
          title: "Alien",
          year: 1979,
          kind: "Movie",
          plot: "",
          genres: [],
          filePaths: ["/Movies/Alien/Alien.mkv"],
          hasPoster: false,
        }],
      }),
    } as Response);
    (global as any).fetch = fetchMock;

    const availableMediaTypes: Array<{ label: string; value: string }> = [];
    const availableGenres: Array<{ label: string; value: string }> = [];
    const { result } = renderHook(() => useMovieSearch({
      session,
      availableMediaTypes,
      availableGenres,
      plexAvailable: true,
    }));
    await waitFor(() => expect(result.current.preferencesLoaded).toBe(true));

    act(() => result.current.setSearchText("club"));
    await act(async () => {
      await new Promise((resolve) => window.setTimeout(resolve, 300));
    });

    expect(getMovieSuggestionsMock).toHaveBeenCalledWith(expect.objectContaining({ query: "club" }));
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/plex/search?q=club&suggestions=true",
      { cache: "no-store" },
    );
    expect(result.current.suggestions).toHaveLength(2);
    expect(result.current.suggestions?.map(({ id }) => id)).toEqual(["db-1", "plex-plex-2"]);
    expect(result.current.suggestions).toEqual(expect.arrayContaining([
      expect.objectContaining({
        id: "db-1",
        title: "Club Las Piranjas",
        source: "plex",
        sourceNameOnly: true,
      }),
      expect.objectContaining({
        id: "plex-plex-2",
        title: "Alien",
        source: "plex",
        sourceNameOnly: false,
      }),
    ]));
  });

  it("ignores a stale autocomplete response when a newer request has completed", async () => {
    jest.useFakeTimers();
    const availableMediaTypes: Array<{ label: string; value: string }> = [];
    const availableGenres: Array<{ label: string; value: string }> = [];
    let resolveFirstRequest!: (value: any) => void;
    let resolveSecondRequest!: (value: any) => void;
    getMovieSuggestionsMock
      .mockImplementationOnce(() => new Promise((resolve) => { resolveFirstRequest = resolve; }))
      .mockImplementationOnce(() => new Promise((resolve) => { resolveSecondRequest = resolve; }));

    const { result } = renderHook(() => useMovieSearch({
      session,
      availableMediaTypes,
      availableGenres,
    }));

    act(() => result.current.setSearchText("ma"));
    await act(async () => jest.advanceTimersByTimeAsync(250));
    act(() => result.current.setSearchText("mat"));
    await act(async () => jest.advanceTimersByTimeAsync(250));
    expect(getMovieSuggestionsMock).toHaveBeenCalledTimes(2);

    await act(async () => {
      resolveSecondRequest([{ id: "2", title: "Matrix", subtitle: null, diskid: "R01F2" }]);
      await Promise.resolve();
    });
    expect(result.current.suggestions).toEqual([expect.objectContaining({ id: "2" })]);

    await act(async () => {
      resolveFirstRequest([{ id: "1", title: "Maverick", subtitle: null, diskid: "R01F1" }]);
      await Promise.resolve();
    });
    expect(result.current.suggestions).toEqual([expect.objectContaining({ id: "2" })]);
    jest.useRealTimers();
  });

  it("persists a disabled autocomplete setting and makes no suggestion request", async () => {
    jest.useFakeTimers();
    getMovieSuggestionsMock.mockResolvedValue([]);
    localStorage.setItem("moviesSearchState", JSON.stringify({
      filters: moviesSearchInitialFilters,
      searchText: "ma",
      recentRandomMovieIds: [],
      autocompleteEnabled: false,
    }));
    sessionStorage.setItem("moviesSearchText", "ma");

    const { result } = renderHook(() => useMovieSearch({
      session,
      availableMediaTypes: [],
      availableGenres: [],
    }));

    await act(async () => jest.advanceTimersByTimeAsync(250));
    expect(result.current.autocompleteEnabled).toBe(false);
    expect(getMovieSuggestionsMock).not.toHaveBeenCalled();

    act(() => result.current.setAutocompleteEnabled(true));
    await act(async () => jest.advanceTimersByTimeAsync(250));
    expect(getMovieSuggestionsMock).toHaveBeenCalledWith(expect.objectContaining({ query: "ma" }));
    await waitFor(() => expect(saveUserSearchPreferencesMock).toHaveBeenCalledWith(
      session.userName,
      JSON.stringify({ filters: moviesSearchInitialFilters, autocompleteEnabled: true }),
    ));
    jest.useRealTimers();
  });

  it("restores the tab's search text without reading or persisting a shared search text", async () => {
    localStorage.setItem("moviesSearchState", JSON.stringify({
      filters: moviesSearchInitialFilters,
      searchText: "search from another tab",
      recentRandomMovieIds: [],
      autocompleteEnabled: true,
    }));
    sessionStorage.setItem("moviesSearchText", "this tab's search");
    getMoviesMock.mockResolvedValue({
      videos: { videos: [], requestMeta: { totalCount: 0 } },
    } as any);

    const { result } = renderHook(() => useMovieSearch({
      session,
      availableMediaTypes: [],
      availableGenres: [],
    }));

    await waitFor(() => {
      expect(result.current.searchText).toBe("this tab's search");
      expect(getMoviesMock).toHaveBeenCalledWith(
        "this tab's search",
        expect.anything(),
        expect.anything(),
        expect.anything(),
        expect.anything(),
        false,
        expect.anything(),
        expect.anything(),
        [],
        "jan",
        10,
        0,
      );
    });
    await waitFor(() => {
      const persistedState = JSON.parse(localStorage.getItem("moviesSearchState") ?? "{}");
      expect(persistedState).not.toHaveProperty("searchText");
      expect(sessionStorage.getItem("moviesSearchText")).toBe("this tab's search");
    });
  });

  it("searches the selected suggestion's complete title without navigating away", async () => {
    getMoviesMock.mockResolvedValue({
      videos: {
        videos: [makeMovie("42")],
        requestMeta: { totalCount: 1 },
      },
    } as any);

    const { result } = renderHook(() => useMovieSearch({
      session,
      availableMediaTypes: [],
      availableGenres: [],
    }));

    await act(async () => {
      await result.current.handleSuggestionSelect({
        id: "42",
        title: "The Matrix",
        subtitle: null,
        diskid: "R01F1",
      });
    });

    expect(result.current.searchText).toBe("The Matrix");
    expect(getMoviesMock).toHaveBeenCalledWith(
      "The Matrix",
      expect.anything(),
      expect.anything(),
      expect.anything(),
      expect.anything(),
      false,
      expect.anything(),
      expect.anything(),
      [],
      "jan",
      10,
      0,
    );
  });

  it("should cap recent random history at 100 and keep normal search from mutating it", async () => {
    localStorage.setItem("moviesSearchState", JSON.stringify({
      filters: {
        deleteMode: "INCLUDE_DELETED",
        tvSeriesMode: "INCLUDE_TVSERIES",
        filterForFavorites: false,
        filterForWatchAgain: false,
        filterForMediaTypes: [],
        filterForGenres: [],
        includePlex: false,
        randomExcludeDeleted: true,
      },
      searchText: "",
      recentRandomMovieIds: Array.from({ length: 100 }, (_, index) => `${index + 1}`),
    }));

    getMoviesMock
      .mockResolvedValueOnce({
        videos: {
          videos: [makeMovie("101"), makeMovie("102")],
          requestMeta: { totalCount: 2 },
        },
      } as any)
      .mockResolvedValueOnce({
        videos: {
          videos: [makeMovie("201")],
          requestMeta: { totalCount: 1 },
        },
      } as any);

    const { result } = renderHook(() => useMovieSearch({
      session,
      availableMediaTypes: [],
      availableGenres: [],
    }));

    await act(async () => {
      await result.current.handleRandomSearchRequest({} as any);
    });

    await waitFor(() => {
      const stored = JSON.parse(localStorage.getItem("moviesSearchState") ?? "{}");
      expect(stored.recentRandomMovieIds).toHaveLength(100);
      expect(stored.recentRandomMovieIds[0]).toBe("3");
      expect(stored.recentRandomMovieIds.at(-1)).toBe("102");
    });

    await act(async () => {
      result.current.setSearchText("manual");
    });

    await act(async () => {
      await result.current.handleSearchSubmit({
        preventDefault: jest.fn(),
      } as any);
    });

    await waitFor(() => {
      const stored = JSON.parse(localStorage.getItem("moviesSearchState") ?? "{}");
      expect(stored.recentRandomMovieIds).toHaveLength(100);
      expect(stored.recentRandomMovieIds.at(-1)).toBe("102");
    });
  });

  it("should normalize numeric persisted and returned random ids before forwarding exclusions", async () => {
    localStorage.setItem("moviesSearchState", JSON.stringify({
      filters: {
        deleteMode: "INCLUDE_DELETED",
        tvSeriesMode: "INCLUDE_TVSERIES",
        filterForFavorites: false,
        filterForWatchAgain: false,
        filterForMediaTypes: [],
        filterForGenres: [],
        includePlex: false,
        randomExcludeDeleted: true,
      },
      searchText: "",
      recentRandomMovieIds: [3053, 2444],
    }));

    getMoviesMock
      .mockResolvedValueOnce({
        videos: {
          videos: [makeMovie(2150), makeMovie(2944)],
          requestMeta: { totalCount: 2 },
        },
      } as any)
      .mockResolvedValueOnce({
        videos: {
          videos: [makeMovie("5001")],
          requestMeta: { totalCount: 1 },
        },
      } as any);

    const { result } = renderHook(() => useMovieSearch({
      session,
      availableMediaTypes: [],
      availableGenres: [],
    }));

    await act(async () => {
      await result.current.handleRandomSearchRequest({} as any);
    });

    await act(async () => {
      await result.current.handleRandomSearchRequest({} as any);
    });

    expect(getMoviesMock.mock.calls[1][8]).toEqual(["3053", "2444", "2150", "2944"]);

    await waitFor(() => {
      const stored = JSON.parse(localStorage.getItem("moviesSearchState") ?? "{}");
      expect(stored.recentRandomMovieIds).toEqual(["3053", "2444", "2150", "2944", "5001"]);
    });
  });
});
