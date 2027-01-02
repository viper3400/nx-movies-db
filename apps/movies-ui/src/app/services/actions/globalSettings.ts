"use server";

import { isPlexIndexRefreshMinutes } from "@nx-movies-db/shared-types";
import { signApiToken } from "../../../lib/graphql-auth";
import { requestPlexRefreshSetting } from "../../../lib/plex-refresh-setting.server";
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
