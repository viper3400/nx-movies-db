/** @jest-environment node */

import { getAllowedSession } from "../../../services/actions/getAllowedSession";
import { signApiToken } from "../../../../lib/graphql-auth";
import { getPlexDatabaseMatches } from "../../../services/actions/getMovies";
import { GET } from "./route";

jest.mock("../../../services/actions/getAllowedSession");
jest.mock("../../../../lib/graphql-auth");
jest.mock("../../../services/actions/getMovies", () => ({
  getPlexDatabaseMatches: jest.fn().mockResolvedValue(new Map([["12", { id: "db-12", nameOnly: true }]])),
}));

afterEach(() => jest.restoreAllMocks());

it("returns mapped collection genre names for Plex cards and preserves unmapped labels", async () => {
  jest.replaceProperty(process, "env", {
    ...process.env,
    PLEX_URL: "http://plex.example",
    PLEX_TOKEN: "plex-test-token",
    GRAPHQL_URL: "http://movies.example/graphql",
  });
  jest.mocked(getAllowedSession).mockResolvedValue({
    userName: "Tester",
    eMail: "tester@example.com",
    ownerId: 1,
    avatarUrl: "",
    permissions: 20,
  });
  jest.mocked(signApiToken).mockResolvedValue("test-token");
  const fetchMock = jest.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = new URL(String(input));
    switch (url.pathname) {
    case "/graphql":
      return Response.json({
        data: {
          providerGenreMappings: [{ scope: "42", providerKey: "18", genreId: 7 }],
          genres: [{ id: 7, name: "Comedy" }],
        },
      });
    case "/library/sections":
      return Response.json({ MediaContainer: { Directory: [{ key: "42" }] } });
    case "/library/sections/42/genre":
      return Response.json({ MediaContainer: { Directory: [{ key: "18", title: "Komödie" }] } });
    case "/search":
      return Response.json({
        MediaContainer: {
          Metadata: url.searchParams.get("type") === "1" ? [{
            ratingKey: "12",
            title: "A Night at the Movies",
            librarySectionID: 42,
            type: "movie",
            Guid: [{ id: "tmdb://603" }],
            Genre: [{ tag: "Komödie" }, { tag: "Drama" }],
            file: "/movies/a-night-at-the-movies.mkv",
          }] : [],
        },
      });
    default:
      throw new Error(`Unexpected request: ${url}`);
    }
  });

  const response = await GET(new Request("http://movies.example/api/plex/search?q=A%20Night"));
  expect(response.status).toBe(200);
  const body = await response.json();
  expect(body).toMatchObject({
    results: [{
      title: "A Night at the Movies", tmdbId: "603", genres: ["Comedy", "Drama"], genreIds: [7],
      matchedDatabaseMovie: { id: "db-12", nameOnly: true },
    }],
  });
  expect(body.results[0]).not.toHaveProperty("filePaths");
  expect(fetchMock.mock.calls.filter(([url]) => url === "http://movies.example/graphql")).toHaveLength(1);
  expect(getPlexDatabaseMatches).toHaveBeenCalledWith(
    "A Night", "INCLUDE_DELETED", "INCLUDE_TVSERIES", false, false, [], "Tester", [],
    [expect.objectContaining({ plexId: "12" })],
  );
});
