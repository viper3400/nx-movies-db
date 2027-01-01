import { hasObviousPlexMatch, hasSameMovieFolder, hasSameMovieTitle, hasSameTmdbId } from "./plex-matching";

describe("hasObviousPlexMatch", () => {
  it("matches the same TMDB ID when paths and titles differ", () => {
    expect(hasSameTmdbId(
      { title: "Local title", istv: false, imdbID: "tmdb:movie:603" },
      { title: "Plex title", kind: "Movie", tmdbId: "603", filePaths: ["/plex/different.mkv"] },
    )).toBe(true);
  });

  it("does not match the same TMDB ID across movie and TV kinds", () => {
    expect(hasSameTmdbId(
      { title: "The Office", istv: false, imdbID: "tmdb:movie:603" },
      { title: "The Office", kind: "TV", tmdbId: "603" },
    )).toBe(false);
    expect(hasSameTmdbId(
      { title: "The Office", istv: true, imdbID: "tmdb:tv:603" },
      { title: "The Office", kind: "Movie", tmdbId: "603" },
    )).toBe(false);
  });

  it("ignores missing, malformed, and non-TMDB database references", () => {
    expect(hasSameTmdbId(
      { title: "Movie", istv: false, imdbID: "ofdb:603" },
      { title: "Movie", kind: "Movie", tmdbId: "603" },
    )).toBe(false);
    expect(hasSameTmdbId(
      { title: "Movie", istv: false, imdbID: "tmdb:movie:603" },
      { title: "Movie", kind: "Movie" },
    )).toBe(false);
  });

  it("matches equal titles and folders when local drive and Plex mount prefixes differ", () => {
    expect(hasObviousPlexMatch(
      { title: "Amélie", filename: "D:\\Movies\\Amelie\\Amelie.mkv" },
      { title: "Amelie", filePaths: ["/media/Movies/Amelie/Amelie.mkv"] },
    )).toBe(true);
  });

  it("matches a database filename ending in .mkv to the Plex movie title", () => {
    expect(hasObviousPlexMatch(
      {
        title: "Club Las Piranjas.mkv",
        filename: "V:\\Filme\\Club Las Piranjas\\Club Las Piranjas.mkv",
      },
      {
        title: "Club Las Piranjas",
        filePaths: ["/volume1/video/Filme/Club Las Piranjas/Club Las Piranjas.mkv"],
      },
    )).toBe(true);
  });

  it("matches a Plex title with a trailing release year", () => {
    expect(hasObviousPlexMatch(
      {
        title: "Club Las Piranjas.mkv",
        filename: "V:\\Filme\\Club Las Piranjas\\Club Las Piranjas.mkv",
      },
      {
        title: "Club Las Piranjas (1995)",
        filePaths: ["/volume1/video/Filme/Club Las Piranjas/Club Las Piranjas.mkv"],
      },
    )).toBe(true);
  });

  it("matches a database path wrapped in literal quotes", () => {
    expect(hasObviousPlexMatch(
      {
        title: "Club Las Piranjas",
        filename: "\"V:\\Filme\\Club Las Piranjas\\Club Las Piranjas.mkv\"",
      },
      {
        title: "Club Las Piranjas",
        filePaths: ["/volume1/video/Filme/Club Las Piranjas/Club Las Piranjas.mkv"],
      },
    )).toBe(true);
  });

  it("uses the same folder as a strong match even when titles differ", () => {
    expect(hasSameMovieFolder(
      {
        title: "Club Las Piranjas.mkv",
        filename: "V:\\Filme\\Club Las Piranjas\\Club Las Piranjas.mkv",
      },
      {
        title: "Club Las Piranjas (1995)",
        filePaths: ["/volume1/video/Filme/Club Las Piranjas/Club Las Piranjas.mkv"],
      },
    )).toBe(true);
    expect(hasObviousPlexMatch(
      {
        title: "Different database title",
        filename: "V:\\Filme\\Club Las Piranjas\\Club Las Piranjas.mkv",
      },
      {
        title: "Club Las Piranjas (1995)",
        filePaths: ["/volume1/video/Filme/Club Las Piranjas/Club Las Piranjas.mkv"],
      },
    )).toBe(true);
  });

  it("does not title-match a Plex show to a collection movie", () => {
    expect(hasSameMovieTitle(
      { title: "The Office", istv: false },
      { title: "The Office", kind: "TV", filePaths: ["/shows/The Office/episode.mkv"] },
    )).toBe(false);
    expect(hasSameMovieTitle(
      { title: "The Office", istv: true },
      { title: "The Office", kind: "Movie", filePaths: ["/movies/The Office.mkv"] },
    )).toBe(false);
  });

  it("does not path-match different Plex media types, even for an identical path", () => {
    expect(hasObviousPlexMatch(
      {
        title: "The Office",
        filename: "V:\\Filme\\The Office\\The Office.mkv",
        istv: false,
      },
      {
        title: "The Office",
        kind: "TV",
        filePaths: ["V:\\Filme\\The Office\\The Office.mkv"],
      },
    )).toBe(false);
  });

  it("recognizes a title-only match when the paths differ", () => {
    expect(hasSameMovieTitle(
      { title: "Club Las Piranjas", filename: "V:\\Filme\\Club Las Piranjas\\Club Las Piranjas.mkv" },
      { title: "Club Las Piranjas", filePaths: ["/different/location/Club Las Piranjas.mkv"] },
    )).toBe(true);
    expect(hasObviousPlexMatch(
      { title: "Club Las Piranjas", filename: "V:\\Filme\\Club Las Piranjas\\Club Las Piranjas.mkv" },
      { title: "Club Las Piranjas", filePaths: ["/different/location/Club Las Piranjas.mkv"] },
    )).toBe(false);
  });

  it("matches a Plex show when its episode file is nested below the collection folder", () => {
    expect(hasObviousPlexMatch(
      {
        title: "Club Las Piranjas",
        filename: "V:\\Serien\\Club Las Piranjas",
        istv: true,
      },
      {
        title: "Club Las Piranjas",
        kind: "TV",
        filePaths: ["/volume1/video/Serien/Club Las Piranjas/Season 1/Episode 1.mkv"],
      },
    )).toBe(true);
  });

  it("does not match when the normalized folder differs", () => {
    expect(hasObviousPlexMatch(
      { title: "Amelie", filename: "D:\\Movies\\Amelie\\Amelie.mkv" },
      { title: "Amelie", filePaths: ["/media/Movies/Amelie (Director's Cut)/Amelie.mkv"] },
    )).toBe(false);
    expect(hasObviousPlexMatch(
      { title: "Amelie 2", filename: "D:\\Movies\\Amelie\\Amelie.mkv" },
      { title: "Amelie", filePaths: ["/media/Movies/Amelie/Amelie.mkv"] },
    )).toBe(true);
  });
});
