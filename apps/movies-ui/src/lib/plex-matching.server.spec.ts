import { matchPlexItem } from "./plex-matching.server";

describe("server-side Plex matching", () => {
  it("matches a movie by TMDB ID", () => {
    expect(matchPlexItem(
      { title: "Different name", imdbID: "tmdb:movie:603", istv: false },
      { type: "movie", ratingKey: "1", Guid: [{ id: "tmdb://603" }] },
    )).toMatchObject({ matched: true, nameOnly: false, ratingKey: "1" });
  });

  it("matches a TV show from a nested episode path", () => {
    expect(matchPlexItem(
      { title: "Series title", filename: "/mnt/video/Series title", istv: true },
      { type: "show", title: "Different label", ratingKey: "2" },
      ["/media/Series title/Season 1/Episode 1.mkv"],
    )).toMatchObject({ matched: true, nameOnly: false });
  });

  it("uses normalized title as a name-only fallback", () => {
    expect(matchPlexItem(
      { title: "Amélie (2001).mkv", istv: false },
      { type: "movie", title: "Amelie", ratingKey: "3" },
    )).toMatchObject({ matched: true, nameOnly: true });
  });

  it("does not match across movie and TV types", () => {
    expect(matchPlexItem(
      { title: "The Office", istv: false },
      { type: "show", title: "The Office" },
    )).toBeUndefined();
  });
});
