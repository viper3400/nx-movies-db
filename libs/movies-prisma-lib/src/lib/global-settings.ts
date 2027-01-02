import {
  DEFAULT_PLEX_INDEX_REFRESH_MINUTES,
  isPlexIndexRefreshMinutes,
} from "@nx-movies-db/shared-types";
import prisma from "./prisma-client";

const PLEX_INDEX_REFRESH_KEY = "plexIndexRefreshMinutes";

export async function getPlexIndexRefreshMinutes(): Promise<number> {
  const setting = await prisma.movies_global_settings.findUnique({
    where: { key: PLEX_INDEX_REFRESH_KEY },
  });
  return isPlexIndexRefreshMinutes(setting?.value) ? setting.value : DEFAULT_PLEX_INDEX_REFRESH_MINUTES;
}

export async function savePlexIndexRefreshMinutes(minutes: number): Promise<number> {
  await prisma.movies_global_settings.update({
    where: { key: PLEX_INDEX_REFRESH_KEY },
    data: { value: minutes },
  });
  return minutes;
}
