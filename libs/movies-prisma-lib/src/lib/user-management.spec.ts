jest.mock("../prismaclient", () => ({
  prisma: {
    videodb_users: {
      create: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
    },
    videodb_videodata: {
      groupBy: jest.fn(),
    },
    homewebbridge_usermoviesettings: {
      groupBy: jest.fn(),
    },
    homewebbridge_userseen: {
      groupBy: jest.fn(),
    },
  },
}));

import { prisma } from "../prismaclient";
import { addAllowedUser, getUsersForManagement, USER_PERMISSION } from "./user-management";

describe("user management data access", () => {
  const users = prisma.videodb_users;

  afterEach(() => {
    jest.clearAllMocks();
  });

  function mockEmptyUserCounts() {
    jest.mocked(prisma.videodb_videodata.groupBy).mockResolvedValue([] as never);
    jest.mocked(prisma.homewebbridge_usermoviesettings.groupBy).mockResolvedValue([] as never);
    jest.mocked(prisma.homewebbridge_userseen.groupBy).mockResolvedValue([] as never);
  }

  it("adds a normalized email as a normal user", async () => {
    mockEmptyUserCounts();
    jest.mocked(users.findFirst).mockResolvedValue(null);
    jest.mocked(users.create).mockResolvedValue({
      id: 1,
      name: "Morgan",
      email: "morgan@example.com",
      permissions: USER_PERMISSION.USER,
    } as never);

    await expect(addAllowedUser(" Morgan ", " Morgan@Example.com ")).resolves.toMatchObject({
      name: "Morgan",
      email: "morgan@example.com",
      permissions: 20,
    });
    expect(users.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          name: "Morgan",
          email: "morgan@example.com",
          permissions: 20,
        },
      }),
    );
  });

  it("reactivates an existing email row instead of creating a duplicate", async () => {
    mockEmptyUserCounts();
    jest.mocked(users.findFirst).mockResolvedValue({ id: 9 } as never);
    jest.mocked(users.update).mockResolvedValue({
      id: 9,
      name: "Morgan",
      email: "morgan@example.com",
      permissions: USER_PERMISSION.USER,
    } as never);

    await addAllowedUser("Morgan", "morgan@example.com");

    expect(users.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 9 },
        data: { name: "Morgan", email: "morgan@example.com", permissions: 20 },
      }),
    );
    expect(users.create).not.toHaveBeenCalled();
  });

  it("rejects a blank name or malformed email", async () => {
    await expect(addAllowedUser(" ", "morgan@example.com")).rejects.toThrow(
      "A user name is required.",
    );
    await expect(addAllowedUser("Morgan", "not-an-email")).rejects.toThrow(
      "Enter a valid email address.",
    );
    expect(users.findFirst).not.toHaveBeenCalled();
  });

  it("lists only users with a populated email address", async () => {
    jest.mocked(users.findMany).mockResolvedValue([]);
    mockEmptyUserCounts();

    await getUsersForManagement();

    expect(users.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { email: { not: null, notIn: [""] } } }),
    );
  });

  it("adds owner, favourite, watch-again, and seen counts per user", async () => {
    jest.mocked(users.findMany).mockResolvedValue([
      { id: 9, name: "Morgan", email: "morgan@example.com", permissions: 20 },
    ] as never);
    jest.mocked(prisma.videodb_videodata.groupBy).mockResolvedValue([
      { owner_id: 9, _count: { _all: 11 } },
    ] as never);
    jest.mocked(prisma.homewebbridge_usermoviesettings.groupBy)
      .mockResolvedValueOnce([{ asp_username: "Morgan", _count: { _all: 4 } }] as never)
      .mockResolvedValueOnce([{ asp_username: "Morgan", _count: { _all: 2 } }] as never);
    jest.mocked(prisma.homewebbridge_userseen.groupBy).mockResolvedValue([
      { asp_username: "Morgan", _count: { _all: 31 } },
    ] as never);

    await expect(getUsersForManagement()).resolves.toMatchObject([
      {
        id: 9,
        ownerCount: 11,
        favouriteCount: 4,
        watchAgainCount: 2,
        seenCount: 31,
      },
    ]);
  });
});
