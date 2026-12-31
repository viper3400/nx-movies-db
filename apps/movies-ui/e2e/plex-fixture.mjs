import { createServer } from "node:http";

const section = { key: "42", title: "Filme", type: "movie" };
const genre = { key: "18", title: "Komödie" };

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
  case "/search":
    container = {
      Metadata: url.searchParams.get("type") === "1" && /^A Comedy in the Collection \(seed \d+\)$/.test(title) ? [{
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
