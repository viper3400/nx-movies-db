import { hasObviousPlexMatch, hasSameMovieFolder, hasSameMovieTitle } from "./plex-matching";

describe("hasObviousPlexMatch", () => {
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
