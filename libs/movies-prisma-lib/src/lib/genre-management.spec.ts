jest.mock("../prismaclient", () => ({
  prisma: {
    videodb_genres: {
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      findUnique: jest.fn(),
      delete: jest.fn(),
    },
    movies_provider_genre_mappings: {
      count: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
    },
  },
}));

import { prisma } from "../prismaclient";
import {
  createGenre,
  deleteUnusedGenre,
  getGenresForManagement,
  renameGenre,
  assignProviderGenre,
  getProviderGenreMappings,
  removeProviderGenreMapping,
} from "./genre-management";

const genres = prisma.videodb_genres;

describe("genre management data access", () => {
  afterEach(() => jest.clearAllMocks());

  it("returns genres with assigned movie counts", async () => {
    jest.mocked(genres.findMany).mockResolvedValue([
      { id: 2, name: "Drama", _count: { videodb_videogenre: 3 } },
    ] as never);
    await expect(getGenresForManagement()).resolves.toEqual([
      { id: 2, name: "Drama", movieCount: 3 },
    ]);
  });

  it("trims and creates a genre", async () => {
    jest.mocked(genres.findMany).mockResolvedValue([] as never);
    jest.mocked(genres.create).mockResolvedValue({
      id: 5,
      name: "Mystery",
      _count: { videodb_videogenre: 0 },
    } as never);
    await expect(createGenre(" Mystery ")).resolves.toEqual({
      id: 5,
      name: "Mystery",
      movieCount: 0,
    });
  });

  it("rejects blank and case-insensitive duplicate names", async () => {
    await expect(createGenre("  ")).rejects.toThrow("A genre name is required.");
    jest.mocked(genres.findMany).mockResolvedValue([{ id: 1, name: "Drama" }] as never);
    await expect(createGenre(" drama ")).rejects.toThrow("A genre with this name already exists.");
    expect(genres.create).not.toHaveBeenCalled();
  });

  it("renames without changing the genre ID", async () => {
    jest.mocked(genres.findMany).mockResolvedValue([{ id: 4, name: "Old" }] as never);
    jest.mocked(genres.update).mockResolvedValue({
      id: 4,
      name: "New",
      _count: { videodb_videogenre: 2 },
    } as never);
    await expect(renameGenre(4, "New")).resolves.toEqual({
      id: 4,
      name: "New",
      movieCount: 2,
    });
    expect(genres.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 4 } }));
  });

  it("deletes an unused genre but refuses one assigned to movies", async () => {
    jest.mocked(genres.findUnique)
      .mockResolvedValueOnce({ id: 3, _count: { videodb_videogenre: 0 } } as never)
      .mockResolvedValueOnce({ id: 7, _count: { videodb_videogenre: 1 } } as never);
    jest.mocked(genres.delete).mockResolvedValue({ id: 3 } as never);
    await expect(deleteUnusedGenre(3)).resolves.toBe(3);
    await expect(deleteUnusedGenre(7)).rejects.toThrow("Genres assigned to movies cannot be deleted.");
    expect(genres.delete).toHaveBeenCalledTimes(1);
  });

  it("allows one provider identity to map to multiple local genres and keeps scopes separate", async () => {
    jest.mocked(genres.findUnique)
      .mockResolvedValueOnce({ id: 4 } as never)
      .mockResolvedValueOnce({ id: 6 } as never)
      .mockResolvedValueOnce({ id: 4 } as never);
    const create = prisma.movies_provider_genre_mappings.create;
    jest.mocked(create)
      .mockResolvedValueOnce({ id: 1, provider: "tmdb", scope: "movie", providerKey: "18", label: "Drama", genreId: 4 } as never)
      .mockResolvedValueOnce({ id: 2, provider: "tmdb", scope: "movie", providerKey: "18", label: "Drama", genreId: 6 } as never)
      .mockResolvedValueOnce({ id: 3, provider: "tmdb", scope: "tv", providerKey: "18", label: "Drama", genreId: 4 } as never);
    await expect(assignProviderGenre("tmdb", "movie", "18", "Drama", 4)).resolves.toMatchObject({ id: 1 });
    await expect(assignProviderGenre("tmdb", "movie", "18", "Drama", 6)).resolves.toMatchObject({ id: 2 });
    await expect(assignProviderGenre("tmdb", "tv", "18", "Drama", 4)).resolves.toMatchObject({ id: 3 });
    expect(create).toHaveBeenCalledTimes(3);
    expect(create).toHaveBeenNthCalledWith(1, { data: { provider: "tmdb", scope: "movie", providerKey: "18", label: "Drama", genreId: 4 } });
    expect(create).toHaveBeenNthCalledWith(2, { data: { provider: "tmdb", scope: "movie", providerKey: "18", label: "Drama", genreId: 6 } });
    expect(create).toHaveBeenNthCalledWith(3, { data: { provider: "tmdb", scope: "tv", providerKey: "18", label: "Drama", genreId: 4 } });
  });

  it("lists and removes provider mappings", async () => {
    jest.mocked(prisma.movies_provider_genre_mappings.findMany).mockResolvedValue([] as never);
    await expect(getProviderGenreMappings()).resolves.toEqual([]);
    jest.mocked(prisma.movies_provider_genre_mappings.delete).mockResolvedValue({ id: 8 } as never);
    await expect(removeProviderGenreMapping(8)).resolves.toBe(8);
  });
});
