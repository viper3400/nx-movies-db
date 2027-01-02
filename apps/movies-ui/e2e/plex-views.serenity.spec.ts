import { type Page } from "@playwright/test";
import { test } from "@serenity-js/playwright-test";
import { Ensure, includes, isPresent, matches, not } from "@serenity-js/assertions";
import { Duration, Task, Wait } from "@serenity-js/core";
import {
  Attribute,
  By,
  Enter,
  Key,
  Navigate,
  PageElement,
  PageElements,
  Page as SerenityPage,
  Click,
  Cookie,
  Press,
  Text,
  isVisible,
} from "@serenity-js/web";

const PlexViews = {
  searchField: PageElement.located(By.css("[data-testid='MovieSearchField']")).describedAs("collection search"),
  preferencesLoaded: PageElement.located(By.css("[data-user-preferences-loaded='true']")).describedAs("saved search preferences"),
  resultTitles: PageElements.located(By.css("[data-testid='movie-card-title']")).describedAs("movie result titles"),
  movieTitle: PageElement.located(By.css("[data-testid='movie-card-title']")).describedAs("movie title"),
  card: (title: string) => PageElement.located(By.css(`[data-testid^='movie-card-']:not([data-testid='movie-card-title']):has-text("${title}")`))
    .describedAs(`movie card for "${title}"`),
  plexBadge: (title: string) => PageElements.located(By.css("[data-slot='chip-label']"))
    .of(PageElements.located(By.css("[data-testid^='movie-card-']:not([data-testid='movie-card-title'])"))
      .where(Text, includes(title)).first())
    .where(Text, includes("PLEX"))
    .first()
    .describedAs(`Plex badge for "${title}"`),
  detailsButton: PageElement.located(By.css("[data-test-id='show-details-button']")).describedAs("movie details action"),
  editButton: PageElement.located(By.css("[data-testid='edit-movie-button']")).describedAs("edit movie action"),
  createButton: PageElement.located(By.css("[data-testid='edit-movie-button']")).describedAs("create collection entry action"),
  tmdbReviewBackToSearch: PageElement.located(By.css("[data-testid='tmdb-review-back-to-search']")).describedAs("choose another TMDB result action"),
  tmdbApplyButton: PageElement.located(By.css("[data-testid='tmdb-merge-apply']")).describedAs("apply reviewed TMDB metadata"),
  titleField: PageElement.located(By.css("[data-testid='video-field-title']")).describedAs("new collection movie title"),
  diskIdField: PageElement.located(By.css("[data-testid='video-field-diskid']")).describedAs("new collection movie disk ID"),
  saveButton: PageElement.located(By.css("[data-testid='editable-form-save']")).describedAs("save imported movie"),
  markSeenButton: PageElement.located(By.css("[data-testid='seen-today-button']")).describedAs("mark as seen action"),
};

const defaultFilters = {
  deleteMode: "INCLUDE_DELETED",
  tvSeriesMode: "INCLUDE_TVSERIES",
  filterForFavorites: false,
  filterForWatchAgain: false,
  filterForMediaTypes: [],
  filterForGenres: [],
  includePlex: true,
  randomExcludeDeleted: true,
};

async function savePreferences(page: Page) {
  const response = await page.request.post("/api/graphql-proxy", {
    data: {
      query: `mutation SaveSearchPreferences($userName: String!, $filters: String!) {
        saveUserSearchPreferences(userName: $userName, filters: $filters)
      }`,
      variables: {
        userName: "Tester",
        filters: JSON.stringify({ filters: defaultFilters, autocompleteEnabled: false }),
      },
    },
  });
  if (!response.ok()) throw new Error(`Could not save search preferences: HTTP ${response.status()}`);
}

async function seedMovie(page: Page) {
  const token = Date.now() + Math.floor(Math.random() * 1_000_000);
  const title = `The Library Match for Plex (seed ${token})`;
  const response = await page.request.post("/api/graphql-proxy", {
    data: {
      query: `mutation SeedPlexViewMovie($title: String!, $diskid: String!, $filename: String!, $year: Int!, $istv: Int!, $lastupdate: DateTime!, $mediatype: Int!, $owner_id: Int!) {
        upsertVideoData(title: $title, diskid: $diskid, filename: $filename, year: $year, istv: $istv, lastupdate: $lastupdate, mediatype: $mediatype, owner_id: $owner_id) { id }
      }`,
      variables: {
        title,
        diskid: `R${String(Math.floor((token % 10_000) / 100)).padStart(2, "0")}F9D${String(token % 100).padStart(2, "0")}`,
        filename: "/movies/the-library-match-for-plex.mkv",
        year: 2024,
        istv: 0,
        lastupdate: "2024-01-02T00:00:00.000Z",
        mediatype: 14,
        owner_id: 1,
      },
    },
  });
  const body = await response.json();
  if (!response.ok() || body.errors || !body.data?.upsertVideoData?.id) {
    throw new Error(`Could not seed Plex-backed movie: ${JSON.stringify(body.errors)}`);
  }
  return { id: Number(body.data.upsertVideoData.id), title };
}

async function markMovieAsSeen(page: Page, movieId: number) {
  const response = await page.request.post("/api/graphql-proxy", {
    data: {
      query: `mutation MarkMovieSeen($movieId: Int!, $userName: String!, $viewDate: String!, $viewGroup: String!) {
        createUserSeenEntry(movieId: $movieId, userName: $userName, viewDate: $viewDate, viewGroup: $viewGroup) { movieId }
      }`,
      variables: {
        movieId,
        userName: "Tester",
        viewDate: new Date().toISOString(),
        viewGroup: "VG_Default",
      },
    },
  });
  const body = await response.json();
  if (!response.ok() || body.errors) throw new Error(`Could not mark Plex-backed movie as seen: ${JSON.stringify(body.errors)}`);
}

const SearchesFor = (title: string) =>
  Task.where(`#actor searches for "${title}"`,
    Enter.theValue(title).into(PlexViews.searchField),
    Press.the(Key.Enter).in(PlexViews.searchField),
  );

const OpensTheCollectionDetails = (movieId: number) =>
  Task.where("#actor opens the database movie details",
    Navigate.to(`/details/${movieId}`),
  );

async function stubPlexMovieAndTmdbDetails(page: Page) {
  await page.route("**/api/plex/item/42020", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({
      id: "42020",
      title: "A Plex-Only Story",
      plot: "A story available only in the Plex library.",
      runtime: 90,
      rating: 7.4,
      genres: ["Drama"],
      istv: false,
      tmdbId: "603",
    }),
  }));
  await page.route("**/api/tmdb/movie/603", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({
      id: 603,
      title: "The Matrix",
      originalTitle: "The Matrix",
      mediaKind: "movie",
      language: "en-US",
      productionCountries: ["United States"],
      voteAverage: 8.2,
      runtime: 136,
      releaseDate: "1999-03-31",
      genres: ["Action", "Science Fiction"],
      tmdbGenreIds: [28, 878],
      directors: ["Lana Wachowski", "Lilly Wachowski"],
      cast: [],
      overview: "A computer hacker learns the nature of his reality.",
      posterUrl: "https://image.example/matrix.jpg",
      backdropUrl: "https://image.example/matrix-backdrop.jpg",
      imdbId: "tt0133093",
    }),
  }));
}

const OpensPlexMovieForImport = () =>
  Task.where("#actor opens a Plex movie for collection import",
    Cookie.set({
      name: "movies-e2e-user",
      value: "tester@example.com",
      domain: new URL(process.env.E2E_BASE_URL ?? "http://localhost:3000").hostname,
      path: "/",
    }),
    Navigate.to("/details/plex-42020"),
    Wait.until(PlexViews.movieTitle, isVisible()),
    Ensure.that(PlexViews.createButton, isPresent()),
    Click.on(PlexViews.createButton),
    Wait.until(PlexViews.tmdbReviewBackToSearch, isVisible()),
  );

test.describe("Plex-backed movie views", () => {
  test("shows a Plex badge and database actions on a matched movie's details", async ({ actorCalled, page }) => {
    const { id: movieId, title } = await seedMovie(page);
    const actor = actorCalled("Riley");

    await actor.attemptsTo(
      OpensTheCollectionDetails(movieId),
      Wait.upTo(Duration.ofSeconds(20)).until(PlexViews.movieTitle, isVisible()),
      Wait.upTo(Duration.ofSeconds(20)).until(PlexViews.plexBadge(title), isVisible()),
      Ensure.that(PlexViews.editButton, isPresent()),
      Ensure.that(PlexViews.markSeenButton, isPresent()),
    );
  });

  test("shows a Plex badge for a seen database movie and keeps its details action", async ({ actorCalled, page }) => {
    const { id: movieId, title } = await seedMovie(page);
    await markMovieAsSeen(page, movieId);
    const actor = actorCalled("Jordan");

    await actor.attemptsTo(
      Navigate.to("/seen"),
      Wait.upTo(Duration.ofSeconds(20)).until(PlexViews.card(title), isVisible()),
      Wait.upTo(Duration.ofSeconds(20)).until(PlexViews.plexBadge(title), isVisible()),
      Ensure.that(PlexViews.detailsButton, isPresent()),
      Ensure.that(PlexViews.markSeenButton, not(isPresent())),
      Ensure.that(Text.ofAll(PlexViews.resultTitles), not(includes("A Plex-Only Story"))),
    );
  });

  test("directly loads Plex-only details as read-only", async ({ actorCalled }) => {
    const actor = actorCalled("Morgan");

    await actor.attemptsTo(
      Navigate.to("/details/plex-42020"),
      Wait.until(PlexViews.movieTitle, isVisible()),
      Ensure.that(Text.of(PlexViews.movieTitle), includes("A Plex-Only Story")),
      Ensure.that(Text.of(PlexViews.card("A Plex-Only Story")), includes("A story available only in the Plex library.")),
      Ensure.that(PlexViews.createButton, isPresent()),
      Ensure.that(PlexViews.markSeenButton, not(isPresent())),
    );
  });

  test("reviews and persists the exact TMDB match for a Plex movie", async ({ actorCalled, page }) => {
    await stubPlexMovieAndTmdbDetails(page);
    const token = Date.now() % 1_000_000;
    const diskId = `R${String(Math.floor(token / 10_000)).padStart(2, "0")}F${String(Math.floor(token / 100) % 100).padStart(2, "0")}D${String(token % 100).padStart(2, "0")}`;
    const actor = actorCalled("Avery");

    await actor.attemptsTo(
      OpensPlexMovieForImport(),
      Ensure.that(SerenityPage.current().url().href, matches(/\/edit\/new\?title=A%20Plex-Only%20Story&mediaKind=movie&tmdbId=603$/)),
      Ensure.that(PlexViews.tmdbReviewBackToSearch, isPresent()),
      Click.on(PlexViews.tmdbApplyButton),
      Ensure.that(Attribute.called("value").of(PlexViews.titleField), matches(/The Matrix/)),
      Enter.theValue(diskId).into(PlexViews.diskIdField),
      Press.the(Key.Tab).in(PlexViews.diskIdField),
      Click.on(PlexViews.saveButton),
      Wait.until(SerenityPage.current().url().href, matches(/\/edit\/\d+$/)),
    );

    const savedId = Number(new URL(page.url()).pathname.match(/\/edit\/(\d+)$/)?.[1]);
    const persistedResponse = await page.request.post("/api/graphql-proxy", {
      data: {
        query: `query VerifyPlexImport($id: Int!) {
          videoData(id: $id) { id title imdbID diskid }
        }`,
        variables: { id: savedId },
      },
    });
    const persistedBody = await persistedResponse.json();
    const persistedMovie = persistedBody.data?.videoData;
    if (!persistedResponse.ok() || persistedBody.errors || persistedMovie?.title !== "The Matrix" || persistedMovie?.imdbID !== "tmdb:movie:603" || persistedMovie?.diskid !== diskId) {
      throw new Error(`Plex TMDB import was not persisted as expected: ${JSON.stringify(persistedBody)}`);
    }
  });

  test("keeps collection results available when Plex search is unavailable", async ({ actorCalled, page }) => {
    const { id: movieId, title } = await seedMovie(page);
    await savePreferences(page);
    await page.route("**/api/plex/search**", (route) =>
      route.fulfill({ status: 502, contentType: "application/json", body: JSON.stringify({ error: "Could not connect to Plex." }) }),
    );
    const actor = actorCalled("Casey");

    await actor.attemptsTo(
      Navigate.to("/"),
      Wait.until(PlexViews.searchField, isVisible()),
      Wait.until(PlexViews.preferencesLoaded, isVisible()),
      SearchesFor(title),
      Wait.upTo(Duration.ofSeconds(10)).until(PlexViews.card(title), isVisible()),
      Ensure.that(Text.of(PlexViews.card(title)), includes(title)),
    );
    if (!movieId) throw new Error("Seeded collection movie did not have an ID.");
  });
});
