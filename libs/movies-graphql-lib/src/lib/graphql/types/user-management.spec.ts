jest.mock("@nx-movies-db/movies-prisma-lib", () => ({
  addAllowedUser: jest.fn(),
  getUserByEmail: jest.fn(),
  getUsersForManagement: jest.fn(),
  setUserPermission: jest.fn(),
  USER_PERMISSION: { DELETED: 0, ADMIN: 15, USER: 20 },
  prisma: {},
}));

import { graphql } from "graphql";
import {
  addAllowedUser,
  getUserByEmail,
  getUsersForManagement,
  setUserPermission,
} from "@nx-movies-db/movies-prisma-lib";
import { schema } from "../schema";

const getUserByEmailMock = jest.mocked(getUserByEmail);
const getUsersForManagementMock = jest.mocked(getUsersForManagement);
const setUserPermissionMock = jest.mocked(setUserPermission);
const addAllowedUserMock = jest.mocked(addAllowedUser);

describe("user management authorization", () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it("allows an admin to list users", async () => {
    getUserByEmailMock.mockResolvedValue({
      id: 7,
      name: "Admin",
      email: "admin@example.com",
      permissions: 15,
    });
    getUsersForManagementMock.mockResolvedValue([
      {
        id: 8,
        name: "User",
        email: "user@example.com",
        permissions: 20,
        ownerCount: 11,
        favouriteCount: 4,
        watchAgainCount: 2,
        seenCount: 31,
      },
    ]);

    const result = await graphql({
      schema,
      source:
        "{ usersForManagement { id name permissions ownerCount favouriteCount watchAgainCount seenCount } }",
      contextValue: { jwt: { payload: { email: "admin@example.com" } } },
    });

    expect(result).toEqual({
      data: {
        usersForManagement: [
          {
            id: 8,
            name: "User",
            permissions: 20,
            ownerCount: 11,
            favouriteCount: 4,
            watchAgainCount: 2,
            seenCount: 31,
          },
        ],
      },
    });
  });

  it("denies normal users from listing users", async () => {
    getUserByEmailMock.mockResolvedValue({
      id: 8,
      name: "User",
      email: "user@example.com",
      permissions: 20,
    });

    const result = await graphql({
      schema,
      source: "{ usersForManagement { id } }",
      contextValue: { jwt: { payload: { email: "user@example.com" } } },
    });

    expect(result.errors?.[0]?.extensions.code).toBe("FORBIDDEN");
    expect(getUsersForManagementMock).not.toHaveBeenCalled();
  });

  it("prevents an admin from removing their own admin permission", async () => {
    getUserByEmailMock.mockResolvedValue({
      id: 7,
      name: "Admin",
      email: "admin@example.com",
      permissions: 15,
    });

    const result = await graphql({
      schema,
      source: "mutation { setUserPermission(id: 7, permissions: 20) { id permissions } }",
      contextValue: { jwt: { payload: { email: "admin@example.com" } } },
    });

    expect(result.errors?.[0]?.message).toBe(
      "Admins cannot remove their own admin permissions.",
    );
    expect(setUserPermissionMock).not.toHaveBeenCalled();
  });

  it("prevents an admin from re-adding themself as a normal user", async () => {
    getUserByEmailMock.mockResolvedValue({
      id: 7,
      name: "Admin",
      email: "admin@example.com",
      permissions: 15,
    });

    const result = await graphql({
      schema,
      source:
        "mutation { addAllowedUser(name: \"Admin\", email: \"ADMIN@example.com\") { id permissions } }",
      contextValue: { jwt: { payload: { email: "admin@example.com" } } },
    });

    expect(result.errors?.[0]?.message).toBe(
      "Admins cannot remove their own admin permissions.",
    );
    expect(addAllowedUserMock).not.toHaveBeenCalled();
  });
});
