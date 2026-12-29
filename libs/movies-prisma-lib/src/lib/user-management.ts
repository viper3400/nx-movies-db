import { prisma } from "../prismaclient";

export const USER_PERMISSION = {
  DELETED: 0,
  ADMIN: 15,
  USER: 20,
} as const;

export type ManagedUserPermission = 0 | 15 | 20;

const managedUserSelect = {
  id: true,
  name: true,
  email: true,
  permissions: true,
} as const;

type ManagedUserBase = {
  id: number;
  name: string;
  email: string | null;
  permissions: number | null;
};

async function attachUserCounts(users: ManagedUserBase[]) {
  const [owners, favourites, watchAgains, seenEntries] = await Promise.all([
    prisma.videodb_videodata.groupBy({
      by: ["owner_id"],
      _count: { _all: true },
    }),
    prisma.homewebbridge_usermoviesettings.groupBy({
      by: ["asp_username"],
      where: { is_favorite: true },
      _count: { _all: true },
    }),
    prisma.homewebbridge_usermoviesettings.groupBy({
      by: ["asp_username"],
      where: { watchagain: true },
      _count: { _all: true },
    }),
    prisma.homewebbridge_userseen.groupBy({
      by: ["asp_username"],
      _count: { _all: true },
    }),
  ]);

  const ownersById = new Map(owners.map((entry) => [entry.owner_id, entry._count._all]));
  const favouritesByName = new Map(
    favourites.map((entry) => [entry.asp_username, entry._count._all]),
  );
  const watchAgainsByName = new Map(
    watchAgains.map((entry) => [entry.asp_username, entry._count._all]),
  );
  const seenByName = new Map(seenEntries.map((entry) => [entry.asp_username, entry._count._all]));

  return users.map((user) => ({
    ...user,
    ownerCount: ownersById.get(user.id) ?? 0,
    favouriteCount: favouritesByName.get(user.name) ?? 0,
    watchAgainCount: watchAgainsByName.get(user.name) ?? 0,
    seenCount: seenByName.get(user.name) ?? 0,
  }));
}

export async function getUsersForManagement() {
  const users = await prisma.videodb_users.findMany({
    where: { email: { not: null, notIn: [""] } },
    select: managedUserSelect,
    orderBy: [{ name: "asc" }, { id: "asc" }],
  });
  return attachUserCounts(users);
}

export async function addAllowedUser(name: string, email: string) {
  const normalizedName = name.trim();
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedName) throw new Error("A user name is required.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new Error("Enter a valid email address.");
  }

  const existingUser = await prisma.videodb_users.findFirst({
    where: { email: normalizedEmail },
    select: { id: true },
  });

  let savedUser: ManagedUserBase;
  if (existingUser) {
    savedUser = await prisma.videodb_users.update({
      where: { id: existingUser.id },
      data: { name: normalizedName, email: normalizedEmail, permissions: USER_PERMISSION.USER },
      select: managedUserSelect,
    });
  } else {
    savedUser = await prisma.videodb_users.create({
      data: {
        name: normalizedName,
        email: normalizedEmail,
        permissions: USER_PERMISSION.USER,
      },
      select: managedUserSelect,
    });
  }

  return (await attachUserCounts([savedUser]))[0]!;
}

export async function setUserPermission(id: number, permissions: ManagedUserPermission) {
  const savedUser = await prisma.videodb_users.update({
    where: { id },
    data: { permissions },
    select: managedUserSelect,
  });
  return (await attachUserCounts([savedUser]))[0]!;
}
