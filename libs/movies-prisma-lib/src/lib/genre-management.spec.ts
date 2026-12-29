jest.mock("../prismaclient", () => ({
  prisma: {
    videodb_genres: {
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      findUnique: jest.fn(),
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
});
