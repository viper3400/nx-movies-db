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

export async function getUsersForManagement() {
  return prisma.videodb_users.findMany({
    where: { email: { not: null, notIn: [""] } },
    select: managedUserSelect,
    orderBy: [{ name: "asc" }, { id: "asc" }],
  });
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

  if (existingUser) {
    return prisma.videodb_users.update({
      where: { id: existingUser.id },
      data: { name: normalizedName, email: normalizedEmail, permissions: USER_PERMISSION.USER },
      select: managedUserSelect,
    });
  }

  return prisma.videodb_users.create({
    data: {
      name: normalizedName,
      email: normalizedEmail,
      permissions: USER_PERMISSION.USER,
    },
    select: managedUserSelect,
  });
}

export async function setUserPermission(id: number, permissions: ManagedUserPermission) {
  return prisma.videodb_users.update({
    where: { id },
    data: { permissions },
    select: managedUserSelect,
  });
}
