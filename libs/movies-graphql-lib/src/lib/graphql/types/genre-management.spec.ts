jest.mock("@nx-movies-db/movies-prisma-lib", () => ({
  createGenre: jest.fn(),
  deleteUnusedGenre: jest.fn(),
  getGenresForManagement: jest.fn(),
  getUserByEmail: jest.fn(),
  renameGenre: jest.fn(),
  USER_PERMISSION: { ADMIN: 15 },
}));

import { graphql } from "graphql";
import {
  createGenre,
  deleteUnusedGenre,
  getGenresForManagement,
  getUserByEmail,
  renameGenre,
} from "@nx-movies-db/movies-prisma-lib";
import { schema } from "../schema";

const getUserByEmailMock = jest.mocked(getUserByEmail);

describe("genre management authorization", () => {
  afterEach(() => jest.clearAllMocks());

  it("returns genres and counts for an admin", async () => {
    getUserByEmailMock.mockResolvedValue({ id: 1, permissions: 15 } as never);
    jest.mocked(getGenresForManagement).mockResolvedValue([
      { id: 2, name: "Drama", movieCount: 6 },
    ] as never);
    const result = await graphql({
      schema,
      source: "{ genresForManagement { id name movieCount } }",
      contextValue: { jwt: { payload: { email: "admin@example.com" } } },
    });
    expect(result.data).toEqual({
      genresForManagement: [{ id: 2, name: "Drama", movieCount: 6 }],
    });
  });

  it("denies non-admins and does not run the management query", async () => {
    getUserByEmailMock.mockResolvedValue({ id: 2, permissions: 20 } as never);
    const result = await graphql({
      schema,
      source: "{ genresForManagement { id } }",
      contextValue: { jwt: { payload: { email: "user@example.com" } } },
    });
    expect(result.errors?.[0]?.extensions.code).toBe("FORBIDDEN");
    expect(getGenresForManagement).not.toHaveBeenCalled();
  });

  it("allows an admin to add, rename, and delete an unused genre", async () => {
    getUserByEmailMock.mockResolvedValue({ id: 1, permissions: 15 } as never);
    jest.mocked(createGenre).mockResolvedValue({ id: 9, name: "Mystery", movieCount: 0 } as never);
    jest.mocked(renameGenre).mockResolvedValue({ id: 9, name: "Noir", movieCount: 0 } as never);
    jest.mocked(deleteUnusedGenre).mockResolvedValue(9 as never);
    const contextValue = { jwt: { payload: { email: "admin@example.com" } } };
    const created = await graphql({
      schema,
      source: "mutation { createGenre(name: \"Mystery\") { id name movieCount } }",
      contextValue,
    });
    const renamed = await graphql({
      schema,
      source: "mutation { renameGenre(id: 9, name: \"Noir\") { id name movieCount } }",
      contextValue,
    });
    const deleted = await graphql({
      schema,
      source: "mutation { deleteUnusedGenre(id: 9) }",
      contextValue,
    });
    expect(created.data?.createGenre).toEqual({ id: 9, name: "Mystery", movieCount: 0 });
    expect(renamed.data?.renameGenre).toEqual({ id: 9, name: "Noir", movieCount: 0 });
    expect(deleted.data?.deleteUnusedGenre).toBe(9);
  });
});
