import { Chip, CloseButton } from "@heroui/react";
import { TimeElapsedFormatter } from "../lib";
import { useTranslation } from "react-i18next";

export const SeenChips: React.FC<{
  seenDates?: string[],
  loading: boolean
  deleteSeenDate: (date: string) => Promise<void>;
}> = ({ seenDates, loading, deleteSeenDate }) => {
  const { t } = useTranslation();

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) {
      return "Invalid Date";
    }
    // Format as DD.MM.YYYY
    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0"); // Months are zero-based
    const year = date.getFullYear();

    return `${day}.${month}.${year}`;
  };

  const notSeen = seenDates?.length === 0 || !seenDates;
  const durationString = (seenDates: Date[]) => {
    const durationString = TimeElapsedFormatter.getDurationStringForDateArray(seenDates);
    if (durationString === "0d") return t("movie_card.seen_today");
    return durationString;
  };

  const parsedDates = seenDates?.map(date => new Date(date)).filter(date => !isNaN(date.getTime())) || [];

  return (
    <div className="flex flex-col items-start md:flex-row">
      {
        loading && <Chip
          data-testid="loading_chip"
          className={"mr-4 mb-4 min-h-7 animate-pulse"}
          color="default"
          variant="secondary">
          {t("common.loading")}
        </Chip>
      }
      {!loading && notSeen &&
        <Chip
          data-testid="not_seen_chip"
          className={"mr-4 mb-4 min-h-7"}
          variant="soft"
          color="accent">
          {t("movie_card.not_seen")}
        </Chip>

      }
      {seenDates && seenDates.length > 0 && !loading &&
        <div className="flex shrink-0 items-start">
          <Chip
            data-testid="times_seen_chip"
            className={"mr-4 mb-4 min-h-7"}
            variant="secondary"
            color="accent">
            {seenDates.length} {t("movie_card.times_seen")}
          </Chip>

          <Chip
            data-testid="seen_date_duration_chip"
            color="accent"
            variant="primary"
            className="mr-4 mb-4 min-h-7">
            {durationString(parsedDates)}
          </Chip>
        </div>
      }
      {seenDates && seenDates.length > 0 && !loading &&
        <div className="flex min-w-0 flex-1 flex-row flex-wrap items-start">
          {
            seenDates.map((date, index) => (
              <Chip
                data-testid="seen_date_chip"
                key={index}
                className="mr-4 mb-4"
                color="default"
                variant="soft"
              >
                {formatDate(date.toString())}
                <CloseButton
                  aria-label="close chip"
                  className="-mr-2"
                  onPress={() => void deleteSeenDate(date.toString())}
                />
              </Chip>
            ))}
        </div>
      }
    </div>
  );
};

export default SeenChips;
