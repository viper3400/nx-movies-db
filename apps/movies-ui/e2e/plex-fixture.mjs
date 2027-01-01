import { createServer } from "node:http";

const section = { key: "42", title: "Filme", type: "movie" };
const genre = { key: "18", title: "Komödie" };
const libraryMatch = {
  ratingKey: "42019",
  librarySectionID: Number(section.key),
  title: "The Library Match for Plex",
  type: "movie",
  summary: "A database movie represented in the Plex library.",
  duration: 7_200_000,
  audienceRating: 8.1,
  thumb: "/library/metadata/42019/thumb/1",
  Genre: [{ tag: genre.title }],
  Media: [{ Part: [{ file: "/movies/the-library-match-for-plex.mkv" }] }],
};
const plexOnlyItem = {
  ratingKey: "42020",
  librarySectionID: Number(section.key),
  title: "A Plex-Only Story",
  type: "movie",
  summary: "A story available only in the Plex library.",
  duration: 5_400_000,
  audienceRating: 7.4,
  thumb: "/library/metadata/42020/thumb/1",
  Genre: [{ tag: genre.title }],
  Media: [{ Part: [{ file: "/movies/a-plex-only-story.mkv" }] }],
};

createServer((request, response) => {
  const url = new URL(request.url, "http://127.0.0.1");
  const title = url.searchParams.get("query") ?? "";
  let container;
  switch (url.pathname) {
  case "/library/sections":
    container = { Directory: [section] };
    break;
  case `/library/sections/${section.key}/genre`:
    container = { Directory: [genre] };
    break;
  case `/library/sections/${section.key}/all`:
    container = url.searchParams.get("type") === "4"
      ? { Metadata: [], totalSize: 0 }
      : { Metadata: [libraryMatch], totalSize: 1 };
    break;
  case "/library/metadata/42019":
    container = { Metadata: [libraryMatch] };
    break;
  case "/library/metadata/42020":
    container = { Metadata: [plexOnlyItem] };
    break;
  case "/search":
    container = {
      Metadata: url.searchParams.get("type") === "1" && title === plexOnlyItem.title
        ? [plexOnlyItem]
        : url.searchParams.get("type") === "1" && /^A Comedy in the Collection \(seed \d+\)$/.test(title) ? [{
          ratingKey: "42018",
          librarySectionID: Number(section.key),
          title,
          type: "movie",
          Genre: [{ tag: genre.title }],
          file: "/movies/a-comedy-in-the-collection.mkv",
        }] : [],
    };
    break;
  default:
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { "content-type": "application/json" });
  response.end(JSON.stringify({ MediaContainer: container }));
}).listen(7300, "127.0.0.1");
