/** @jest-environment node */

import { getAllowedSession } from "../../../../services/actions/getAllowedSession";
import { GET } from "./route";

jest.mock("../../../../services/actions/getAllowedSession");

const requestFor = (ratingKey: string) =>
  GET(new Request(`http://movies.example/api/plex/item/${ratingKey}`), {
    params: Promise.resolve({ ratingKey }),
  });

beforeEach(() => {
  Object.defineProperty(globalThis, "fetch", {
    configurable: true,
    writable: true,
    value: jest.fn(),
  });
  jest.mocked(getAllowedSession).mockResolvedValue({
    userName: "Tester",
    eMail: "tester@example.com",
    ownerId: 1,
    avatarUrl: "",
    permissions: 20,
  });
  jest.replaceProperty(process, "env", {
    ...process.env,
    PLEX_URL: "http://plex.example",
    PLEX_TOKEN: "plex-test-token",
  });
});

afterEach(() => {
  jest.restoreAllMocks();
  Reflect.deleteProperty(globalThis, "fetch");
});

it("requires an authenticated session", async () => {
  jest.mocked(getAllowedSession).mockResolvedValueOnce(undefined);
  const fetchMock = jest.spyOn(globalThis, "fetch");

  const response = await requestFor("42020");

  expect(response.status).toBe(401);
  expect(fetchMock).not.toHaveBeenCalled();
});

it("returns safe display metadata for an authenticated Plex item", async () => {
  const fetchMock = jest.mocked(fetch).mockResolvedValue(Response.json({
    MediaContainer: {
      Metadata: [{
        ratingKey: "42020",
        title: "A Plex-Only Story",
        type: "movie",
        summary: "Plex synopsis",
        duration: 5_400_000,
        audienceRating: 7.4,
        thumb: "/library/metadata/42020/thumb/1",
        Genre: [{ tag: "Drama" }],
        Guid: [{ id: "tmdb://603" }],
        Media: [{ Part: [{ file: "/private/plex/path/story.mkv" }] }],
      }],
    },
  }));

  const response = await requestFor("42020");

  expect(response.status).toBe(200);
  const body = await response.json();
  expect(body).toEqual({
    id: "42020",
    title: "A Plex-Only Story",
    plot: "Plex synopsis",
    runtime: 90,
    rating: 7.4,
    genres: ["Drama"],
    istv: false,
    hasPoster: true,
    tmdbId: "603",
  });
  expect(fetchMock).toHaveBeenCalledWith(
    expect.objectContaining({ pathname: "/library/metadata/42020" }),
    expect.objectContaining({ headers: expect.objectContaining({ "X-Plex-Token": "plex-test-token" }) }),
  );
  expect(JSON.stringify(body)).not.toContain("/private/plex/path");
});

it("reports missing Plex configuration without contacting Plex", async () => {
  jest.replaceProperty(process, "env", { ...process.env, PLEX_URL: "", PLEX_TOKEN: "" });
  const fetchMock = jest.mocked(fetch);

  const response = await requestFor("42020");

  expect(response.status).toBe(404);
  expect(fetchMock).not.toHaveBeenCalled();
});

it("returns not found when Plex does not have the requested item", async () => {
  jest.mocked(fetch).mockResolvedValue(Response.json({ MediaContainer: { Metadata: [] } }));

  const response = await requestFor("missing-item");

  expect(response.status).toBe(404);
  expect(await response.json()).toEqual({ error: "Plex item not found." });
});
