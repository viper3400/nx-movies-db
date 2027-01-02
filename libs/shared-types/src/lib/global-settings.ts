export const DEFAULT_PLEX_INDEX_REFRESH_MINUTES = 5;
export const MAX_PLEX_INDEX_REFRESH_MINUTES = 1440;

export function isPlexIndexRefreshMinutes(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value)
    && value >= 1 && value <= MAX_PLEX_INDEX_REFRESH_MINUTES;
}
