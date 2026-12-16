import { groupTvSeasons } from "./group-tv-seasons";
import type { Movie } from "@nx-movies-db/shared-ui";

const createMovie = (overrides: Partial<Movie> = {}): Movie => ({
  id: "1",
  title: "The Expanse",
  subtitle: "Season 1",
  mediaType: "Blu-ray",
  genres: ["Drama"],
  ownerid: 1,
  istv: true,
  plot: "",
  ...overrides,
});

describe("groupTvSeasons", () => {
  it("groups matching TV seasons at the first season's position", () => {
    const movie = createMovie({ title: "Arrival", istv: false, subtitle: "" });
    const seasonTwo = createMovie({ id: "2", subtitle: "Season 2" });
    const seasonOne = createMovie({ id: "1", subtitle: "Season 1" });

    expect(groupTvSeasons([movie, seasonTwo, seasonOne])).toEqual([
      { type: "movie", movie },
      { type: "series", movies: [seasonTwo, seasonOne] },
    ]);
  });

  it("recognizes German season subtitles and does not group a single season", () => {
    const staffel = createMovie({ subtitle: "Staffel 1" });
    const unrelated = createMovie({ id: "2", title: "Other Series", subtitle: "Staffel 1" });

    expect(groupTvSeasons([staffel, unrelated])).toEqual([
      { type: "movie", movie: staffel },
      { type: "movie", movie: unrelated },
    ]);
  });

  it("does not group non-TV entries that mention a season", () => {
    const first = createMovie({ istv: false });
    const second = createMovie({ id: "2", istv: false, subtitle: "Season 2" });

    expect(groupTvSeasons([first, second])).toEqual([
      { type: "movie", movie: first },
      { type: "movie", movie: second },
    ]);
  });

  it("returns every season as an individual movie when stacking is disabled", () => {
    const first = createMovie();
    const second = createMovie({ id: "2", subtitle: "Staffel 2" });

    expect(groupTvSeasons([first, second], false)).toEqual([
      { type: "movie", movie: first },
      { type: "movie", movie: second },
    ]);
  });
});
