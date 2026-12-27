import prisma from "./prisma-client";

export type UserSearchPreferences = {
  userName: string;
  filters: string;
};

export async function getUserSearchPreferences(userName: string): Promise<string | undefined> {
  const preferences = await prisma.movies_user_search_preferences.findUnique({
    where: { userName },
  });
  return preferences?.filters;
}

export async function saveUserSearchPreferences(userName: string, filters: string): Promise<string> {
  const preferences = await prisma.movies_user_search_preferences.upsert({
    where: { userName },
    create: { userName, filters },
    update: { filters },
  });
  return preferences.filters;
}
