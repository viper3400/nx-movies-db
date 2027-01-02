"use server";

import { isPlexIndexRefreshMinutes } from "@nx-movies-db/shared-types";
import { signApiToken } from "../../../lib/graphql-auth";
import { requestPlexRefreshSetting } from "../../../lib/plex-refresh-setting.server";
import { getPlexIndexRefreshStatus, refreshPlexIndexNow } from "../../../lib/plex-matching.server";
import { getCachedPlexRefreshMinutes } from "../../../lib/plex-refresh-setting.server";
import { getAllowedSession } from "./getAllowedSession";

async function requestAsAdministrator(minutes?: number) {
  try {
    const session = await getAllowedSession();
    if (!session?.eMail || session.permissions !== 15) return { ok: false as const };
    const token = await signApiToken({
      sub: String(session.ownerId),
      email: session.eMail,
      name: session.userName,
      expiresIn: "1m",
    });
    return { ok: true as const, minutes: await requestPlexRefreshSetting(token, minutes) };
  } catch {
    return { ok: false as const };
  }
}

export async function getPlexRefreshSetting() {
  return requestAsAdministrator();
}

export async function updatePlexRefreshSetting(minutes: number) {
  if (!isPlexIndexRefreshMinutes(minutes)) return { ok: false as const };
  return requestAsAdministrator(minutes);
}

export async function refreshPlexIndex() {
  const session = await getAllowedSession();
  if (!session?.eMail || session.permissions !== 15) {
    return { ok: false as const, error: "forbidden" as const };
  }
  if (!process.env.PLEX_URL?.trim() || !process.env.PLEX_TOKEN?.trim()) {
    return { ok: false as const, error: "unavailable" as const };
  }
  if (getPlexIndexRefreshStatus().trigger === "timer") {
    return { ok: false as const, error: "busy" as const };
  }
  try {
    if (!await refreshPlexIndexNow()) {
      return { ok: false as const, error: "unavailable" as const };
    }
    return { ok: true as const };
  } catch {
    return { ok: false as const, error: "unavailable" as const };
  }
}

export async function getPlexIndexStatus() {
  const session = await getAllowedSession();
  if (!session?.eMail || session.permissions !== 15) return { ok: false as const };
  const minutes = await getCachedPlexRefreshMinutes();
  const status = getPlexIndexRefreshStatus();
  return {
    ok: true as const,
    ...status,
    nextRefreshAt: status.nextRefreshAt
      ?? (status.state === "idle" && status.lastRefreshAt !== undefined
        ? status.lastRefreshAt + minutes * 60_000
        : undefined),
  };
}
