import { prisma } from "../prismaclient";

export type ProviderGenreMapping = {
  id: number;
  provider: string;
  scope: string;
  providerKey: string;
  label: string;
  genreId: number;
};

const genreWithMovieCount = {
  id: true,
  name: true,
  _count: { select: { videodb_videogenre: true } },
} as const;

export async function getGenresForManagement() {
  const genres = await prisma.videodb_genres.findMany({
    select: genreWithMovieCount,
    orderBy: [{ name: "asc" }, { id: "asc" }],
  });
  return genres.map(({ _count, ...genre }) => ({
    ...genre,
    movieCount: _count.videodb_videogenre,
  }));
}

async function normalizeAndValidateName(name: string, excludingId?: number) {
  const normalizedName = name.trim();
  if (!normalizedName) throw new Error("A genre name is required.");
  if (normalizedName.length > 255) throw new Error("Genre names must be 255 characters or fewer.");

  const existingGenres = await prisma.videodb_genres.findMany({
    where: excludingId === undefined ? undefined : { id: { not: excludingId } },
    select: { id: true, name: true },
  });
  if (existingGenres.some((genre) => genre.name.trim().toLocaleLowerCase() === normalizedName.toLocaleLowerCase())) {
    throw new Error("A genre with this name already exists.");
  }
  return normalizedName;
}

export async function createGenre(name: string) {
  const normalizedName = await normalizeAndValidateName(name);
  const genre = await prisma.videodb_genres.create({
    data: { name: normalizedName },
    select: genreWithMovieCount,
  });
  return { id: genre.id, name: genre.name, movieCount: genre._count.videodb_videogenre };
}

export async function renameGenre(id: number, name: string) {
  const normalizedName = await normalizeAndValidateName(name, id);
  const genre = await prisma.videodb_genres.update({
    where: { id },
    data: { name: normalizedName },
    select: genreWithMovieCount,
  });
  return { id: genre.id, name: genre.name, movieCount: genre._count.videodb_videogenre };
}

export async function deleteUnusedGenre(id: number) {
  const genre = await prisma.videodb_genres.findUnique({
    where: { id },
    select: { id: true, _count: { select: { videodb_videogenre: true } } },
  });
  if (!genre) throw new Error("Genre not found.");
  if (genre._count.videodb_videogenre > 0) {
    throw new Error("Genres assigned to movies cannot be deleted.");
  }
  const mappings = await prisma.movies_provider_genre_mappings.count({ where: { genreId: id } });
  if (mappings > 0) throw new Error("Remove provider genre mappings before deleting this genre.");
  await prisma.videodb_genres.delete({ where: { id } });
  return id;
}

export async function getProviderGenreMappings(provider = "tmdb"): Promise<ProviderGenreMapping[]> {
  return prisma.movies_provider_genre_mappings.findMany({
    where: { provider },
    orderBy: [{ scope: "asc" }, { label: "asc" }, { providerKey: "asc" }],
  });
}

export async function assignProviderGenre(
  provider: string,
  scope: string,
  providerKey: string,
  label: string,
  genreId: number,
): Promise<ProviderGenreMapping> {
  if (![provider, scope, providerKey, label].every((value) => value.trim())) {
    throw new Error("Provider, scope, key, and label are required.");
  }
  const genre = await prisma.videodb_genres.findUnique({ where: { id: genreId }, select: { id: true } });
  if (!genre) throw new Error("Genre not found.");
  return prisma.movies_provider_genre_mappings.create({
    data: { provider: provider.trim(), scope: scope.trim(), providerKey: providerKey.trim(), label: label.trim(), genreId },
  });
}

export async function removeProviderGenreMapping(id: number): Promise<number> {
  await prisma.movies_provider_genre_mappings.delete({ where: { id } });
  return id;
}
