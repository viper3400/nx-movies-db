import {
  DEFAULT_PLEX_INDEX_REFRESH_MINUTES,
  isPlexIndexRefreshMinutes,
} from "@nx-movies-db/shared-types";
import { signApiToken } from "./graphql-auth";

const REFRESH_INTERVAL_QUERY = "query PlexIndexRefreshMinutes { plexIndexRefreshMinutes }";
const SETTINGS_CACHE_MS = 30_000;
let lastKnownMinutes = DEFAULT_PLEX_INDEX_REFRESH_MINUTES;
let nextSettingsCheckAt = 0;
let pendingSettingsCheck: Promise<number> | undefined;

export async function requestPlexRefreshSetting(
  token: string,
  minutes?: number,
): Promise<number> {
  const reading = minutes === undefined;
  const field = reading ? "plexIndexRefreshMinutes" : "setPlexIndexRefreshMinutes";
  const response = await fetch(process.env.GRAPHQL_URL!, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify(reading ? { query: REFRESH_INTERVAL_QUERY } : {
      query: "mutation SetPlexIndexRefreshMinutes($minutes: Int!) { setPlexIndexRefreshMinutes(minutes: $minutes) }",
      variables: { minutes },
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(5_000),
  });
  if (!response.ok) throw new Error("Could not contact the settings service.");
  const result = await response.json() as { data?: Record<string, unknown> };
  const value = result.data?.[field];
  if (!isPlexIndexRefreshMinutes(value)) throw new Error("The settings service returned no valid interval.");
  return value;
}

export async function getCachedPlexRefreshMinutes(): Promise<number> {
  if (pendingSettingsCheck) return pendingSettingsCheck;
  if (!process.env.GRAPHQL_URL || !process.env.JWT_SECRET || Date.now() < nextSettingsCheckAt) return lastKnownMinutes;

  pendingSettingsCheck = signApiToken({
    sub: "plex-index", email: undefined, name: undefined, expiresIn: "1m",
  })
    .then((token) => requestPlexRefreshSetting(token))
    .then((minutes) => { lastKnownMinutes = minutes; })
    .catch(() => { /* Keep serving Plex matches with the last known interval. */ })
    .then(() => lastKnownMinutes)
    .finally(() => {
      nextSettingsCheckAt = Date.now() + SETTINGS_CACHE_MS;
      pendingSettingsCheck = undefined;
    });
  return pendingSettingsCheck;
}
