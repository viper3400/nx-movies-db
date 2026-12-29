jest.mock("../prismaclient", () => ({
  prisma: {
    videodb_users: {
      create: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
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

  it("adds a normalized email as a normal user", async () => {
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

    await getUsersForManagement();

    expect(users.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { email: { not: null, notIn: [""] } } }),
    );
  });
});
