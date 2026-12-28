type PlexMatchCandidate = {
  title: string | null;
  filename?: string | null;
  istv?: boolean;
};

type PlexPathCandidate = {
  title: string;
  filePaths?: string[];
  kind?: string;
};

const normalizeMovieTitle = (title: string) =>
  title
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\.(?:mkv|mp4|m4v|avi|mov|wmv|mpg|mpeg|ts|m2ts|webm)$/i, "")
    .replace(/\s+\((?:19|20)\d{2}\)$/, "")
    .replace(/\s+\[(?:19|20)\d{2}\]$/, "")
    .replace(/\s+/g, " ")
    .trim();

const normalizeMovieFolder = (filePath: string) => {
  const normalized = filePath
    .trim()
    .replace(/^["']+|["']+$/g, "")
    .replace(/\\/g, "/")
    .replace(/^[a-z]:/i, "")
    .replace(/^\/Volumes\/[^/]+/i, "")
    .replace(/^\/?(?:mnt|media|volume\d*)\//i, "")
    .replace(/^video\//i, "")
    .replace(/^\/+/, "");

  const segments = normalized.split("/").filter(Boolean);
  if (segments.length && /\.[^./]+$/.test(segments[segments.length - 1])) segments.pop();
  return segments.join("/").toLowerCase();
};

export const hasSameMovieFolder = (movie: PlexMatchCandidate, plexMovie: PlexPathCandidate) => {
  if (!movie.filename) return false;
  if (plexMovie.kind === "TV" && movie.istv !== true) return false;
  if (plexMovie.kind === "Movie" && movie.istv === true) return false;
  const movieFolder = normalizeMovieFolder(movie.filename);
  return Boolean(movieFolder && (plexMovie.filePaths ?? []).some((filePath) => {
    const plexFolder = normalizeMovieFolder(filePath);
    if (plexFolder === movieFolder) return true;
    return plexMovie.kind === "TV" && plexFolder.startsWith(`${movieFolder}/`);
  }));
};

export const hasSameMovieTitle = (movie: PlexMatchCandidate, plexMovie: PlexPathCandidate) =>
  Boolean(movie.title && normalizeMovieTitle(movie.title) === normalizeMovieTitle(plexMovie.title)) &&
  (plexMovie.kind === "TV"
    ? movie.istv === true
    : plexMovie.kind === "Movie"
      ? movie.istv !== true
      : true);

export const hasObviousPlexMatch = (movie: PlexMatchCandidate, plexMovie: PlexPathCandidate) =>
  hasSameMovieFolder(movie, plexMovie);
