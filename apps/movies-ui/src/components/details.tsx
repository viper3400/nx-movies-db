"use client";

import { useState, useEffect } from "react";
import { getMoviesById } from "../app/services/actions/getMoviesById";
import { getPlexMatchesWhenReady } from "../app/services/actions/getMovies";
import { MovieCard } from "@nx-movies-db/shared-ui";
import { Movie } from "../interfaces";
import { Input, Label, TextField } from "@heroui/react";
import { useTranslation } from "react-i18next";
import { useAppBasePath, useSeenDates, useUserFlags } from "../hooks";

interface DetailsComponentProperties {
  id: string;
  userName: string;
}
export const DetailsComponent = ({ id, userName }: DetailsComponentProperties) => {
  const [movie, setMovie] = useState<Movie>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [readOnlyMode, setReadOnlyMode] = useState<boolean>(true);

  const { appBasePath, imageBaseUrl, posterImageBaseUrl } = useAppBasePath();
  const { loadUserFlagsForMovie, updateUserFlagsForMovie } = useUserFlags(userName);
  const { loadSeenDatesForMovie, setUserSeenDateForMovie, deleteUserSeenDateForMovie } = useSeenDates(userName);

  const { t } = useTranslation();

  const inputVariant = "secondary";

  useEffect(() => {
    let active = true;
    const fetchMovie = async () => {
      try {
        if (id.startsWith("plex-")) {
          const response = await fetch(`/api/plex/item/${encodeURIComponent(id.slice(5))}`, { cache: "no-store" });
          if (!response.ok) throw new Error("Could not load Plex item.");
          const item = await response.json();
          if (active) setMovie({
            id: `plex-${item.id}`, title: item.title, subtitle: "", plot: item.plot, runtime: item.runtime,
            rating: item.rating == null ? undefined : String(item.rating), genres: item.genres, mediaType: "Plex",
            tmdbId: item.tmdbId,
            ownerid: 0, istv: item.istv,
          } as Movie);
          return;
        }
        const fetchedMovie = await getMoviesById(id, "INCLUDE_DELETED");
        const databaseMovie = fetchedMovie?.videos[0];
        if (!active) return;
        setMovie(databaseMovie);
        if (databaseMovie) {
          void getPlexMatchesWhenReady([databaseMovie]).then(([plexMatch]) => {
            if (active && plexMatch.matched) {
              setMovie((current) => current ? { ...current, plexMatch } as Movie : current);
            }
          }).catch(() => undefined);
        }
      } catch (err: any) {
        if (active) setError(err);
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchMovie();
    return () => { active = false; };
  }, [id]);

  if (loading) {
    return <div>Loading...</div>;
  }

  if (error) {
    return <div>Error: {error.message}</div>;
  }
  return (
    <div className="h-full min-h-0">
      {movie &&
        <div className="flex h-full min-h-0 flex-col">
          <MovieCard
            movie={movie}
            sourceBadge={(movie as Movie & { plexMatch?: { matched: boolean } }).plexMatch?.matched ? "PLEX" : undefined}
            imageUrl={id.startsWith("plex-") ? `${appBasePath ?? ""}/api/plex/poster/${encodeURIComponent(id.slice(5))}` : imageBaseUrl + "/" + id}
            bodyBackgroundImageUrl={id.startsWith("plex-") ? `${appBasePath ?? ""}/api/plex/poster/${encodeURIComponent(id.slice(5))}` : posterImageBaseUrl ? `${posterImageBaseUrl}/${id}` : undefined}
            editUrl={id.startsWith("plex-")
              ? `${appBasePath ?? ""}/edit/new?title=${encodeURIComponent(movie.title)}&mediaKind=${movie.istv ? "tv" : "movie"}${(movie as Movie & { tmdbId?: string }).tmdbId ? `&tmdbId=${encodeURIComponent((movie as Movie & { tmdbId?: string }).tmdbId!)}` : ""}`
              : `${appBasePath ?? ""}/edit/${id}`}
            editActionLabel={id.startsWith("plex-") ? "Create" : undefined}
            showUserFlags={!id.startsWith("plex-")}
            showMarkAsSeenButtons={!id.startsWith("plex-")}
            loadSeenDatesForMovie={id.startsWith("plex-") ? async () => [] : loadSeenDatesForMovie}
            loadUserFlagsForMovie={id.startsWith("plex-") ? async (movieId) => ({ movieId, isFavorite: false, isWatchAgain: false }) : loadUserFlagsForMovie}
            updateFlagsForMovie={id.startsWith("plex-") ? async () => undefined : updateUserFlagsForMovie}
            setUserSeenDateForMovie={id.startsWith("plex-") ? async () => undefined : setUserSeenDateForMovie}
            deleteUserSeenDateForMovie={id.startsWith("plex-") ? async () => undefined : deleteUserSeenDateForMovie}
            stretchToFill
            langResources={{
              seenTodayLabel: t("movie_card.seen_today"),
              chooseDateLabel: t("movie_card.choose_date"),
              deletedEntryLabel: t("movie_card.deleted_entry"),
              editLabel: t("movie_card.edit_label")
            }} />
          {!readOnlyMode &&
            <div className="mt-4 space-y-4">
              <TextField isReadOnly={readOnlyMode}>
                <Label>Titel</Label>
                <Input data-testid="details-field-title" defaultValue={movie.title} variant={inputVariant} />
              </TextField>
              <TextField isReadOnly={readOnlyMode}>
                <Label>Subtitel</Label>
                <Input data-testid="details-field-subtitle" defaultValue={movie.subtitle} variant={inputVariant} />
              </TextField>
              <TextField isReadOnly={readOnlyMode}>
                <Label>Diskid</Label>
                <Input data-testid="details-field-diskid" defaultValue={movie.diskid} variant={inputVariant} />
              </TextField>
            </div>
          }
        </div>
      }
    </div>
  );
};
