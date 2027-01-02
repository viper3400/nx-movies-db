import { Button, Card, Chip, ScrollShadow, Separator } from "@heroui/react";
import Image from "next/image";
import { Movie, UserFlagsDTO } from "../interfaces";
import { useEffect, useState } from "react";
import type { Ref } from "react";
import { UserFlagButton } from "./user-flag-button";
import { EyeOutlined } from "../icons/eye-outlined";
import { DatePickerModal } from "./datepicker-modal";
import { DeleteSeenDateModal } from "./delete-seen-date-modal";
import { TvNextOutlined } from "../icons";
import { SeenChips } from "./seen-chips";
import { t } from "i18next";

export interface MovieCardLangResources {
  seenTodayLabel: string;
  chooseDateLabel: string;
  deletedEntryLabel: string;
  editLabel: string;
}
export interface MovieCardProps {
  movie: Movie;
  imageUrl: string;
  bodyBackgroundImageUrl?: string;
  detailsUrl?: string;
  editUrl?: string;
  editActionLabel?: string;
  showDetailsButton?: boolean;
  showMarkAsSeenButtons?: boolean;
  showUserFlags?: boolean;
  sourceBadge?: string;
  plexNameMatch?: boolean;
  loadSeenDatesForMovie: (movieId: string) => Promise<string[]>;
  loadUserFlagsForMovie: (movieId: string) => Promise<UserFlagsDTO>;
  updateFlagsForMovie: (flags: UserFlagsDTO) => Promise<void>;
  setUserSeenDateForMovie: (movieId: string, date: Date) => Promise<void>;
  deleteUserSeenDateForMovie: (movieId: string, date: Date) => Promise<void>;
  onAllSeenDatesDeleted?: (movieId: string) => void;
  langResources: MovieCardLangResources;
  stretchToFill?: boolean;
  seriesStackControl?: {
    seasonPosition: number;
    seasonCount: number;
    isExpanded: boolean;
    onToggle: () => void;
    buttonRef?: Ref<HTMLButtonElement>;
  };
}
export const MovieCard = ({
  movie,
  imageUrl,
  bodyBackgroundImageUrl,
  detailsUrl,
  editUrl,
  editActionLabel,
  showDetailsButton,
  showMarkAsSeenButtons,
  showUserFlags = true,
  sourceBadge,
  plexNameMatch = false,
  loadSeenDatesForMovie,
  loadUserFlagsForMovie,
  updateFlagsForMovie,
  setUserSeenDateForMovie,
  deleteUserSeenDateForMovie,
  onAllSeenDatesDeleted,
  langResources,
  stretchToFill = false,
  seriesStackControl,
}: MovieCardProps) => {

  const [seenDates, setSeenDates] = useState<string[]>([]);
  const [seenDatesLoading, setSeenDatesLoading] = useState(false);
  const [userFlags, setUserFlags] = useState<UserFlagsDTO>();
  const [userFlagsLoading, setUserFlagsLoading] = useState(true);
  const [additionalDataLoaded, setAdditionalDatesLoaded] = useState(false);
  const [deleteModalIsOpen, setDeleteModalIsOpen] = useState(false);
  const [deleteDate, setDeleteDate] = useState("");
  const [isDeletedMovie, setIsDeletedMovie] = useState(false);
  const [pendingRemovalNotification, setPendingRemovalNotification] = useState(false);

  const handleSeenDateDeletion = async (date: string) => {
    await deleteUserSeenDateForMovie(movie.id, new Date(date));
    setSeenDates((prev) => {
      const current = prev ?? [];
      const next = current.filter((seenDate) => seenDate !== date);
      if (next.length === 0) {
        setPendingRemovalNotification(true);
      }
      return next;
    });
    setAdditionalDatesLoaded(false);
  };

  useEffect(() => {
    setIsDeletedMovie(movie.ownerid === 999);
  }, [movie]);

  useEffect(() => {
    if (pendingRemovalNotification && seenDates.length === 0) {
      onAllSeenDatesDeleted?.(movie.id);
      setPendingRemovalNotification(false);
    }
  }, [pendingRemovalNotification, seenDates.length, movie.id, onAllSeenDatesDeleted]);

  useEffect(() => {
    const fetchSeenDates = async () => {
      setSeenDatesLoading(true);
      const dates = await loadSeenDatesForMovie(movie.id);

      setSeenDates(dates);
      setSeenDatesLoading(false);
    };

    const fetchUserFlags = async () => {
      setUserFlagsLoading(true);
      const flags = await loadUserFlagsForMovie(movie.id);
      setUserFlags(flags);
      setUserFlagsLoading(false);
    };

    if (!additionalDataLoaded) {
      fetchSeenDates();
      fetchUserFlags();
      setAdditionalDatesLoaded(true);
    }
  }, [movie.id, additionalDataLoaded, loadSeenDatesForMovie, loadUserFlagsForMovie]);

  return (
    <div key={movie.id} data-testid={`movie-card-${movie.id}`} className={stretchToFill ? "h-full" : undefined}>
      <Card className={`relative overflow-hidden border border-black/32 shadow-[0_10px_36px_rgba(0,0,0,0.14)] dark:border-white/22 dark:shadow-[0_12px_40px_rgba(0,0,0,0.42)] ${stretchToFill ? "flex h-full flex-col" : ""}`}>
        {bodyBackgroundImageUrl && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 bg-cover bg-no-repeat opacity-40 dark:opacity-30 ${stretchToFill ? "bg-center" : "bg-right-top"}`}
            style={{ backgroundImage: `url("${bodyBackgroundImageUrl}")` }}
          />
        )}
        <Card.Header className="relative z-10 flex flex-col items-start gap-1 px-4 py-2 md:flex-row">
          <div className="flex-1 min-w-0 ">
            <div
              data-testid="movie-card-title"
              className="pr-2 text-left text-lg font-semibold [text-shadow:0_1px_2px_rgba(255,255,255,0.68),0_0_24px_rgba(255,255,255,0.32)] dark:[text-shadow:0_1px_2px_rgba(0,0,0,0.88),0_0_26px_rgba(0,0,0,0.62)]"
            >
              {movie.title}
            </div>
            {movie.subtitle && (
              <div className="text-left text-sm [text-shadow:0_1px_2px_rgba(255,255,255,0.58),0_0_18px_rgba(255,255,255,0.24)] dark:[text-shadow:0_1px_2px_rgba(0,0,0,0.82),0_0_20px_rgba(0,0,0,0.56)]">
                {movie.subtitle}
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 mt-2 shrink-0">
            {showUserFlags && (
              <>
                <UserFlagButton
                  userFlagChipProps={{ type: "Favorite", active: userFlags?.isFavorite ?? false, loading: userFlagsLoading }}
                  onPress={async () => {
                    const flags: UserFlagsDTO = { movieId: movie.id, isFavorite: !userFlags?.isFavorite, isWatchAgain: userFlags?.isWatchAgain ?? false };
                    setUserFlags(flags);
                    updateFlagsForMovie(flags);
                  }}
                />
                <UserFlagButton
                  userFlagChipProps={{ type: "Watchagain", active: userFlags?.isWatchAgain ?? false, loading: userFlagsLoading }}
                  onPress={async () => {
                    const flags: UserFlagsDTO = { movieId: movie.id, isFavorite: userFlags?.isFavorite ?? false, isWatchAgain: !userFlags?.isWatchAgain };
                    setUserFlags(flags);
                    updateFlagsForMovie(flags);
                  }}
                />
              </>
            )}
            {movie.istv && (
              <Chip className="bg-accent">
                <TvNextOutlined />
              </Chip>
            )}
            {seriesStackControl && (
              <Button
                isIconOnly={false}
                size="sm"
                variant="outline"
                aria-pressed={seriesStackControl.isExpanded}
                aria-label={t(
                  seriesStackControl.isExpanded
                    ? "movie_card.collapse_seasons"
                    : "movie_card.expand_seasons",
                  {
                    position: seriesStackControl.seasonPosition,
                    count: seriesStackControl.seasonCount,
                  },
                )}
                data-testid="series-stack-toggle"
                onPress={seriesStackControl.onToggle}
                ref={seriesStackControl.buttonRef}
                className={`h-9 min-w-9 gap-1 px-2 ${
                  seriesStackControl.isExpanded
                    ? "border-default-400 bg-default-200 text-foreground dark:bg-default-700"
                    : "border-accent bg-accent text-accent-foreground"
                }`}
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="m12 3 9 5-9 5-9-5 9-5Z" />
                  <path d="m3 12 9 5 9-5M3 16l9 5 9-5" />
                </svg>
                <span>
                  {seriesStackControl.isExpanded
                    ? `${seriesStackControl.seasonPosition}/${seriesStackControl.seasonCount}`
                    : seriesStackControl.seasonCount}
                </span>
              </Button>
            )}
            <span className="relative inline-flex">
              <Chip color="default" size="lg">
                {movie.mediaType}
              </Chip>
              {movie.filename?.trim() && (
                <span
                  aria-hidden="true"
                  className="absolute right-0 top-0 size-2 rounded-full bg-foreground/60"
                />
              )}
            </span>
            {sourceBadge && (
              <span className="relative inline-flex">
                <Chip className="bg-[#e5a00d] text-white" size="lg">{sourceBadge}</Chip>
                {plexNameMatch && (
                  <span
                    aria-label={t("movie_card.plex_title_match_only")}
                    title={t("movie_card.plex_title_match_only")}
                    className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-danger ring-2 ring-background"
                  />
                )}
              </span>
            )}
            {movie.diskid && <Chip color="accent" variant="primary" size="lg">{movie.diskid}</Chip>}
          </div>
        </Card.Header>
        <Separator />
        <div className={stretchToFill ? "flex min-h-0 flex-1 flex-col" : undefined}>
          <Card.Content className={`relative overflow-hidden ${stretchToFill ? "flex flex-1 flex-col" : ""}`}>
            <div className="relative z-10 flex flex-col items-start md:flex-row ">
              {isDeletedMovie &&
                <div className="mr-4 mb-4">
                  <Chip
                    data-testid="deleted-chip"
                    color="danger"
                  >{langResources.deletedEntryLabel}</Chip>
                </div>
              }
              <SeenChips
                seenDates={seenDates ? seenDates : []}
                loading={seenDatesLoading}
                deleteSeenDate={async (date) => {
                  setDeleteDate(date);
                  setDeleteModalIsOpen(true);
                }} />
              <DeleteSeenDateModal
                isOpen={deleteModalIsOpen}
                date={deleteDate}
                onOpenChange={() => setDeleteModalIsOpen(!deleteModalIsOpen)}
                onDeleteConfirmed={(date) => {
                  void handleSeenDateDeletion(date);
                }} />
            </div>
            <div className={`relative z-10 flex gap-4 ${stretchToFill ? "min-h-0 flex-1" : ""}`}>
              <div className="shrink-0">
                {detailsUrl ? (
                  <a href={detailsUrl} target="_blank" rel="noopener noreferrer">
                    <div className="relative h-[180px] w-[120px]">
                      <Image
                        alt="Movie Cover"
                        src={imageUrl}
                        fill
                        sizes="120px"
                        className={`rounded shadow-[0_0_34px_rgba(255,255,255,0.28)] dark:shadow-[0_0_36px_rgba(0,0,0,0.62)] ${stretchToFill ? "object-contain" : "object-cover"}`}
                        unoptimized
                      />
                    </div>
                  </a>
                ) : (
                  <div className="relative h-[180px] w-[120px]">
                    <Image
                      alt="Movie Cover"
                      src={imageUrl}
                      fill
                      sizes="120px"
                      className={`rounded shadow-[0_0_34px_rgba(255,255,255,0.28)] dark:shadow-[0_0_36px_rgba(0,0,0,0.62)] ${stretchToFill ? "object-contain" : "object-cover"}`}
                      unoptimized
                    />
                  </div>
                )}
              </div> <ScrollShadow className={stretchToFill ? "min-h-0 flex-1" : "h-[280px]"}>
                <div className="flex-1 text-left">
                  <p className="text-justify [text-shadow:0_1px_2px_rgba(255,255,255,0.68),0_0_20px_rgba(255,255,255,0.34)] dark:[text-shadow:0_1px_2px_rgba(0,0,0,0.88),0_0_24px_rgba(0,0,0,0.62)]">
                    {movie.plot}
                  </p>
                </div>
              </ScrollShadow>
            </div>
          </Card.Content>
          <Separator />
        </div>

        <Card.Footer className={`relative z-10 ${stretchToFill ? "mt-auto" : ""}`}>
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between w-full">
            <div className="flex gap-4 md:flex-row flex-col">
              <div className="flex gap-2 flex-wrap">
                {movie.genres &&
                  movie.genres.map((genreName: string) => (
                    <Chip key={genreName} color="accent" variant="tertiary">
                      {genreName}
                    </Chip>
                  ))}
              </div>
              <div className="flex gap-2">
                {movie.runtime &&
                  <Chip color="default" variant="tertiary">{movie.runtime} min</Chip>
                }
                {movie.rating &&
                  <Chip color="warning" variant="tertiary">{`${t("movie_card.rating")} ${movie.rating}`}</Chip>
                }
              </div>
            </div>
            <div className="flex flex-col md:flex-row gap-2">
              {showMarkAsSeenButtons && !isDeletedMovie &&
                <>
                  <Button
                    data-testid="seen-today-button"
                    variant="tertiary"
                    onPress={() => {
                      setUserSeenDateForMovie(movie.id, new Date());
                      setAdditionalDatesLoaded(false);
                    }}>
                    <EyeOutlined />
                    {langResources.seenTodayLabel}
                  </Button>
                  <DatePickerModal
                    data-testid="seen-on-date-button"
                    onDateSelected={(date) => {
                      if (date) {
                        setUserSeenDateForMovie(movie.id, date);
                        setAdditionalDatesLoaded(false);
                      }
                    }} />
                </>
              }
              {showDetailsButton && detailsUrl &&
                <Button
                  variant="tertiary"
                  data-test-id="show-details-button"
                  onPress={() => window.open(detailsUrl, "_blank")}>
                  Details
                </Button>
              }
              {editUrl &&
                <Button
                  data-testid="edit-movie-button"
                  variant="secondary"
                  onPress={() => {
                    window.location.href = editUrl;
                  }}
                >
                  {editActionLabel ?? langResources.editLabel}
                </Button>
              }
            </div>
          </div>
        </Card.Footer>
      </Card>
    </div >
  );
};
