import { getCachedPlexRefreshMinutes } from "./plex-refresh-setting.server";

export type PlexDatabaseCandidate = {
  id?: string;
  title?: string | null;
  filename?: string | null;
  imdbID?: string | null;
  istv?: boolean | null;
};

export type PlexSafeMatch = { matched: boolean; nameOnly: boolean; ratingKey?: string; hasPoster?: boolean };
export type PlexItem = {
  ratingKey?: string;
  title?: string;
  type?: string;
  Guid?: Array<{ id?: string }>;
  Media?: Array<{ Part?: Array<{ file?: string }> }>;
  thumb?: string;
  grandparentRatingKey?: string;
  parentRatingKey?: string;
};

type LibraryEntry = { item: PlexItem; paths: string[] };
type PlexIndex = {
  tmdb: Map<string, LibraryEntry>;
  folder: Map<string, LibraryEntry>;
  title: Map<string, LibraryEntry>;
};
type CachedIndex = { index: PlexIndex; refreshedAt: number; durationMs?: number };
type RefreshTrigger = "manual" | "timer" | "startup";
type RefreshStatus = { trigger: RefreshTrigger; startedAt: number } | undefined;

const REFRESH_RETRY_MS = 30_000;
type PlexRuntimeState = {
  cache: Map<string, CachedIndex>;
  pending: Map<string, Promise<PlexIndex | undefined>>;
  retryAfter: Map<string, number>;
  refreshStatus: Map<string, RefreshStatus>;
  refreshTimers: Map<string, ReturnType<typeof setTimeout>>;
  nextRefreshAt: Map<string, number>;
};
const runtime = globalThis as typeof globalThis & { __moviesPlexRuntime?: PlexRuntimeState };
const plexState = runtime.__moviesPlexRuntime ??= {
  cache: new Map(),
  pending: new Map(),
  retryAfter: new Map(),
  refreshStatus: new Map(),
  refreshTimers: new Map(),
  nextRefreshAt: new Map(),
};
const { cache, pending, retryAfter, refreshStatus, refreshTimers, nextRefreshAt } = plexState;

const normalizeTitle = (title: string) => title.normalize("NFKD").replace(/\p{Diacritic}/gu, "").toLowerCase()
  .replace(/\.(?:mkv|mp4|m4v|avi|mov|wmv|mpg|mpeg|ts|m2ts|webm)$/i, "")
  .replace(/\s+\((?:19|20)\d{2}\)$/, "").replace(/\s+\[(?:19|20)\d{2}\]$/, "").replace(/\s+/g, " ").trim();

const normalizePath = (path: string) => {
  const value = path.trim().replace(/^["']+|["']+$/g, "").replace(/\\/g, "/").replace(/^[a-z]:/i, "")
    .replace(/^\/Volumes\/[^/]+/i, "").replace(/^\/?(?:mnt|media|volume\d*)\//i, "").replace(/^video\//i, "").replace(/^\/+/, "");
  const parts = value.split("/").filter(Boolean);
  if (parts.length && /\.[^./]+$/.test(parts[parts.length - 1])) parts.pop();
  return parts.join("/").toLowerCase();
};

const getItemTmdbId = (item: PlexItem) => item.Guid
  ?.map(({ id }) => id?.match(/(?:tmdb|themoviedb):\/\/(\d+)(?:[?/#]|$)/i)?.[1])
  .find((id): id is string => Boolean(id));

const getCandidateTmdb = (candidate: PlexDatabaseCandidate) => {
  const match = candidate.imdbID?.trim().match(/^tmdb:(movie|tv):(\d+)$/i);
  return match ? `${match[1].toLowerCase()}:${match[2]}` : undefined;
};

const getKind = (item: PlexItem) => item.type === "show" ? "tv" : item.type === "movie" ? "movie" : undefined;
const tmdbKey = (kind: string, id: string) => `${kind}:${id}`;
const titleKey = (kind: string, title: string) => `${kind}:${normalizeTitle(title)}`;

function getPaths(item: PlexItem) {
  return (item.Media ?? []).flatMap((media) =>
    (media.Part ?? []).map((part) => part.file).filter((path): path is string => Boolean(path)),
  );
}

function createIndex(items: LibraryEntry[]): PlexIndex {
  const index: PlexIndex = { tmdb: new Map(), folder: new Map(), title: new Map() };
  for (const entry of items) {
    const { item, paths } = entry;
    const kind = getKind(item);
    if (!kind) continue;
    const tmdbId = getItemTmdbId(item);
    if (tmdbId) index.tmdb.set(tmdbKey(kind, tmdbId), entry);
    if (item.title) index.title.set(titleKey(kind, item.title), entry);
    for (const filePath of paths) {
      const folder = normalizePath(filePath);
      if (!folder) continue;
      if (kind === "movie") {
        index.folder.set(`${kind}:${folder}`, entry);
      } else {
        const segments = folder.split("/");
        for (let end = 1; end <= segments.length; end += 1) {
          index.folder.set(`${kind}:${segments.slice(0, end).join("/")}`, entry);
        }
      }
    }
  }
  return index;
}

export function matchPlexItem(candidate: PlexDatabaseCandidate, item: PlexItem, paths = getPaths(item)): PlexSafeMatch | undefined {
  const kind = getKind(item);
  if (kind && (kind === "tv") !== (candidate.istv === true)) return;
  const candidateTmdb = getCandidateTmdb(candidate);
  const itemTmdb = getItemTmdbId(item);
  const tmdbMatch = Boolean(candidateTmdb && itemTmdb && candidateTmdb === `${kind ?? (candidate.istv ? "tv" : "movie")}:${itemTmdb}`);
  const dbPath = candidate.filename ? normalizePath(candidate.filename) : "";
  const pathMatch = Boolean(dbPath && paths.some((filePath) => {
    const folder = normalizePath(filePath);
    return folder === dbPath || (kind === "tv" && folder.startsWith(`${dbPath}/`));
  }));
  const titleMatch = Boolean(candidate.title && item.title && normalizeTitle(candidate.title) === normalizeTitle(item.title));
  if (!tmdbMatch && !pathMatch && !titleMatch) return;
  return { matched: true, nameOnly: !tmdbMatch && !pathMatch, ratingKey: item.ratingKey, hasPoster: Boolean(item.thumb) };
}

function lookup(index: PlexIndex, candidate: PlexDatabaseCandidate): PlexSafeMatch | undefined {
  const kind = candidate.istv ? "tv" : "movie";
  const tmdbId = getCandidateTmdb(candidate);
  const tmdbMatch = tmdbId ? index.tmdb.get(tmdbId) : undefined;
  if (tmdbMatch) {
    return { matched: true, nameOnly: false, ratingKey: tmdbMatch.item.ratingKey, hasPoster: Boolean(tmdbMatch.item.thumb) };
  }
  const folder = candidate.filename ? normalizePath(candidate.filename) : "";
  const folderMatch = folder ? index.folder.get(`${kind}:${folder}`) : undefined;
  if (folderMatch) {
    return { matched: true, nameOnly: false, ratingKey: folderMatch.item.ratingKey, hasPoster: Boolean(folderMatch.item.thumb) };
  }
  const titleMatch = candidate.title ? index.title.get(titleKey(kind, candidate.title)) : undefined;
  if (titleMatch) {
    return { matched: true, nameOnly: true, ratingKey: titleMatch.item.ratingKey, hasPoster: Boolean(titleMatch.item.thumb) };
  }
  return undefined;
}

async function fetchLibraryIndex(key: string, base: string, token: string): Promise<PlexIndex> {
  const headers = { Accept: "application/json", "X-Plex-Token": token };
  const root = `${base.replace(/\/+$/, "")}/`;
  const sectionsResponse = await fetch(new URL("/library/sections", root), {
    headers, cache: "no-store", signal: AbortSignal.timeout(10_000),
  });
  if (!sectionsResponse.ok) throw new Error("Plex unavailable");
  const sections = (await sectionsResponse.json())?.MediaContainer?.Directory ?? [];
  const allItems: LibraryEntry[] = [];
  const showsByRatingKey = new Map<string, LibraryEntry>();
  for (const section of sections) {
    if (!["movie", "show"].includes(section?.type) || section.key == null) continue;
    let start = 0;
    const shows = new Map<string, PlexItem>();
    while (true) {
      const url = new URL(`/library/sections/${encodeURIComponent(String(section.key))}/all`, root);
      url.searchParams.set("includeGuids", "1");
      url.searchParams.set("X-Plex-Container-Start", String(start));
      url.searchParams.set("X-Plex-Container-Size", "500");
      const response = await fetch(url, { headers, cache: "no-store", signal: AbortSignal.timeout(10_000) });
      if (!response.ok) throw new Error("Plex unavailable");
      const container = (await response.json())?.MediaContainer;
      const metadata: PlexItem[] = container?.Metadata ?? [];
      for (const item of metadata) {
        const entry = { item, paths: getPaths(item) };
        allItems.push(entry);
        if (item.type === "show" && item.ratingKey) {
          shows.set(String(item.ratingKey), item);
          showsByRatingKey.set(String(item.ratingKey), entry);
        }
      }
      start += metadata.length;
      if (!metadata.length || start >= Number(container?.totalSize ?? start)) break;
    }

    // Plex exposes show episodes as type=4 section items on supported servers.
    // Fall back to bounded allLeaves requests for shows omitted from that endpoint.
    const episodePaths = new Map<string, string[]>();
    let episodeStart = 0;
    let sectionEpisodesAvailable = true;
    while (sectionEpisodesAvailable) {
      const url = new URL(`/library/sections/${encodeURIComponent(String(section.key))}/all`, root);
      url.searchParams.set("type", "4");
      url.searchParams.set("includeMedia", "1");
      url.searchParams.set("X-Plex-Container-Start", String(episodeStart));
      url.searchParams.set("X-Plex-Container-Size", "500");
      let response: Response;
      try {
        response = await fetch(url, { headers, cache: "no-store", signal: AbortSignal.timeout(10_000) });
      } catch {
        sectionEpisodesAvailable = false;
        break;
      }
      if (!response.ok) {
        sectionEpisodesAvailable = false;
        break;
      }
      const container = (await response.json())?.MediaContainer;
      const episodes: PlexItem[] = container?.Metadata ?? [];
      for (const episode of episodes) {
        const showKey = episode.grandparentRatingKey;
        if (!showKey) continue;
        const paths = getPaths(episode);
        if (paths.length) episodePaths.set(showKey, [...(episodePaths.get(showKey) ?? []), ...paths]);
      }
      episodeStart += episodes.length;
      if (!episodes.length || episodeStart >= Number(container?.totalSize ?? episodeStart)) break;
    }

    const showsWithoutPaths = [...shows].filter(([key]) => !episodePaths.has(key));
    for (let offset = 0; offset < showsWithoutPaths.length; offset += 8) {
      await Promise.all(showsWithoutPaths.slice(offset, offset + 8).map(async ([showKey]) => {
        try {
          const paths: string[] = [];
          let leafStart = 0;
          let leafTotal = 0;
          do {
            const url = new URL(`/library/metadata/${encodeURIComponent(showKey)}/allLeaves`, root);
            url.searchParams.set("includeMedia", "1");
            url.searchParams.set("X-Plex-Container-Start", String(leafStart));
            url.searchParams.set("X-Plex-Container-Size", "500");
            const response = await fetch(url, { headers, cache: "no-store", signal: AbortSignal.timeout(10_000) });
            if (!response.ok) return;
            const container = (await response.json())?.MediaContainer;
            const leaves: PlexItem[] = container?.Metadata ?? [];
            paths.push(...leaves.flatMap(getPaths));
            leafTotal = Number(container?.totalSize ?? 0);
            leafStart += leaves.length;
            if (!leaves.length) break;
          } while (leafStart < leafTotal);
          if (paths.length) episodePaths.set(showKey, paths);
        } catch { /* Missing episode paths disable only the folder signal. */ }
      }));
    }
    for (const [showKey, paths] of episodePaths) {
      const entry = showsByRatingKey.get(showKey);
      if (entry) entry.paths = paths;
    }
  }
  const index = createIndex(allItems);
  cache.set(key, { index, refreshedAt: Date.now() });
  retryAfter.delete(key);
  return index;
}

function startRefresh(key: string, base: string, token: string, trigger: RefreshTrigger, force = false) {
  const existing = pending.get(key);
  if (existing) return trigger === "manual" && refreshStatus.get(key)?.trigger === "timer" ? undefined : existing;
  if (!force && (retryAfter.get(key) ?? 0) > Date.now()) return undefined;
  const startedAt = Date.now();
  refreshStatus.set(key, { trigger, startedAt });
  console.info(`[Plex index] Refresh started (trigger: ${trigger}).`);
  const refresh = fetchLibraryIndex(key, base, token)
    .then((index) => {
      const durationMs = Date.now() - startedAt;
      const cached = cache.get(key);
      if (cached) cached.durationMs = durationMs;
      console.info(`[Plex index] Refresh finished (trigger: ${trigger}, duration: ${durationMs}ms).`);
      scheduleNextRefresh(key, base, token);
      return index;
    })
    .catch((error: unknown) => {
      retryAfter.set(key, Date.now() + REFRESH_RETRY_MS);
      const durationMs = Date.now() - startedAt;
      console.error(`[Plex index] Refresh failed (trigger: ${trigger}, duration: ${durationMs}ms).`, error);
      scheduleRefresh(key, base, token, REFRESH_RETRY_MS);
      return undefined;
    })
    .finally(() => {
      pending.delete(key);
      refreshStatus.delete(key);
    });
  pending.set(key, refresh);
  return refresh;
}

function scheduleRefresh(key: string, base: string, token: string, delayMs: number) {
  const existing = refreshTimers.get(key);
  if (existing) clearTimeout(existing);
  const dueAt = Date.now() + delayMs;
  nextRefreshAt.set(key, dueAt);
  const timer = setTimeout(() => {
    refreshTimers.delete(key);
    nextRefreshAt.delete(key);
    const refresh = startRefresh(key, base, token, "timer");
    if (!refresh) scheduleRefresh(key, base, token, REFRESH_RETRY_MS);
  }, delayMs);
  refreshTimers.set(key, timer);
}

function scheduleNextRefresh(key: string, base: string, token: string) {
  void getCachedPlexRefreshMinutes().then((minutes) => {
    scheduleRefresh(key, base, token, minutes * 60_000);
  });
}

export async function refreshPlexIndexNow(): Promise<boolean> {
  const base = process.env.PLEX_URL?.trim();
  const token = process.env.PLEX_TOKEN?.trim();
  if (!base || !token) return false;

  const key = `${base}|${token}`;
  if (pending.has(key) && refreshStatus.get(key)?.trigger === "timer") return false;
  const refresh = startRefresh(key, base, token, "manual", true);
  return Boolean(await refresh);
}

export function getPlexIndexRefreshStatus() {
  const base = process.env.PLEX_URL?.trim();
  const token = process.env.PLEX_TOKEN?.trim();
  if (!base || !token) return { state: "unavailable" as const, lastRefreshAt: undefined, nextRefreshAt: undefined };
  const key = `${base}|${token}`;
  const cached = cache.get(key);
  const running = refreshStatus.get(key);
  return {
    state: running ? "refreshing" as const : "idle" as const,
    trigger: running?.trigger,
    lastRefreshAt: cached?.refreshedAt,
    lastRefreshDurationMs: cached?.durationMs,
    nextRefreshAt: nextRefreshAt.get(key),
  };
}

function getCachedOrRefreshIndex(): PlexIndex | undefined {
  const base = process.env.PLEX_URL?.trim();
  const token = process.env.PLEX_TOKEN?.trim();
  if (!base || !token) return undefined;
  const key = `${base}|${token}`;
  const cached = cache.get(key);
  if (!cached) {
    void startRefresh(key, base, token, "startup");
  } else if (!refreshTimers.has(key) && !pending.has(key)) {
    scheduleNextRefresh(key, base, token);
  }
  // Check the current interval against the last successful refresh so changes
  // also apply to an already-warm index. Matching can keep using that index.
  void getCachedPlexRefreshMinutes().then((minutes) => {
    const current = cache.get(key);
    if (current && Date.now() - current.refreshedAt >= minutes * 60_000) {
      void startRefresh(key, base, token, "timer");
    }
  });
  return cached?.index;
}

export function warmPlexIndex() {
  getCachedOrRefreshIndex();
}

export function resolvePlexMatches(candidates: PlexDatabaseCandidate[]): PlexSafeMatch[] {
  const index = getCachedOrRefreshIndex();
  if (!index) return candidates.map(() => ({ matched: false, nameOnly: false }));
  return candidates.map((candidate) => lookup(index, candidate) ?? ({ matched: false, nameOnly: false }));
}

export async function resolvePlexMatchesWhenReady(candidates: PlexDatabaseCandidate[]): Promise<PlexSafeMatch[]> {
  const base = process.env.PLEX_URL?.trim();
  const token = process.env.PLEX_TOKEN?.trim();
  if (!base || !token) return candidates.map(() => ({ matched: false, nameOnly: false }));
  const key = `${base}|${token}`;
  const cachedIndex = getCachedOrRefreshIndex();
  if (cachedIndex) return candidates.map((candidate) => lookup(cachedIndex, candidate) ?? ({ matched: false, nameOnly: false }));
  let refresh = pending.get(key);
  if (!refresh) {
    // A failed startup warmup is throttled for background refreshes, but an
    // explicit match request should be allowed to retry immediately.
    retryAfter.delete(key);
    refresh = startRefresh(key, base, token, "startup");
  }
  if (!refresh) return candidates.map(() => ({ matched: false, nameOnly: false }));

  let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<undefined>((resolve) => {
    timeoutHandle = setTimeout(() => resolve(undefined), 15_000);
  });
  const refreshedIndex = await Promise.race([refresh, timeout]);
  if (timeoutHandle) clearTimeout(timeoutHandle);
  const index = refreshedIndex ?? cache.get(key)?.index;
  if (!index) return candidates.map(() => ({ matched: false, nameOnly: false }));
  return candidates.map((candidate) => lookup(index, candidate) ?? ({ matched: false, nameOnly: false }));
}
