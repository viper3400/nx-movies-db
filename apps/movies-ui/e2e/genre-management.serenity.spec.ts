import { expect, type Page } from "@playwright/test";
import { test } from "@serenity-js/playwright-test";
import {
  Ensure,
  contain,
  equals,
  includes,
  isPresent,
  not,
} from "@serenity-js/assertions";
import { Actor, Duration, Task, Wait } from "@serenity-js/core";
import {
  By,
  Attribute,
  Clear,
  Click,
  Enter,
  Key,
  Navigate,
  PageElement,
  PageElements,
  Press,
  Text,
  isEnabled,
  isVisible,
} from "@serenity-js/web";

const GenreSidebarItem = PageElement.located(
  By.css("[data-testid='administration-sidebar-item-genres']"),
).describedAs("genres administration section");

const GenreManagementHeading = PageElement.located(
  By.css("main h1"),
).describedAs("genre management heading");

const GenreManagement = {
  addName: PageElement.located(
    By.css("[data-testid='genre-management-add-input']"),
  ).describedAs("new genre name"),
  addGenre: PageElement.located(
    By.css("[data-testid='genre-management-add-button']"),
  ).describedAs("add genre"),
  genreNames: PageElements.located(
    By.css("[data-testid^='genre-management-row-']"),
  ).describedAs("genre names"),
  name: (id: number) =>
    PageElement.located(
      By.css(`[data-testid='genre-management-row-${id}']`),
    ).describedAs(`genre ${id} name`),
  movieCount: (id: number) =>
    PageElement.located(
      By.css(`tr:has([data-testid='genre-management-row-${id}']) td:nth-child(2)`),
    ).describedAs(`movie count for genre ${id}`),
  rename: (id: number) =>
    PageElement.located(
      By.css(`[data-testid='genre-management-rename-${id}']`),
    ).describedAs(`rename genre ${id}`),
  editName: (id: number) =>
    PageElement.located(
      By.css(`[data-testid='genre-management-edit-input-${id}']`),
    ).describedAs(`edited name for genre ${id}`),
  saveRename: (id: number) =>
    PageElement.located(
      By.css(`[data-testid='genre-management-save-${id}']`),
    ).describedAs(`save genre ${id} name`),
  delete: (id: number) =>
    PageElement.located(
      By.css(`[data-testid='genre-management-delete-${id}']`),
    ).describedAs(`delete genre ${id}`),
};

const TmdbRefresh = {
  open: PageElement.located(
    By.css("[data-testid='tmdb-refresh-toggle']"),
  ).describedAs("TMDB metadata refresh"),
  mappedScienceFiction: PageElement.located(
    By.css("[data-testid='tmdb-merge-genre-science-fiction']"),
  ).describedAs("configured Science Fiction genre mapping"),
  backToSearch: PageElement.located(
    By.css("[data-testid='tmdb-review-back-to-search']"),
  ).describedAs("return to TMDB search"),
  manualGenrePicker: PageElement.located(
    By.css("[data-testid='tmdb-merge-manual-genre-select']"),
  ).describedAs("temporary genre picker"),
  applySelectedMetadata: PageElement.located(
    By.css("[data-testid='tmdb-merge-apply']"),
  ).describedAs("apply selected TMDB metadata"),
};

const VideoEditor = {
  tmdbReference: PageElement.located(
    By.css("[data-testid='video-field-imdbID']"),
  ).describedAs("stored TMDB reference"),
  genres: PageElement.located(
    By.css("[data-testid='video-field-genres']"),
  ).describedAs("selected local genres"),
  save: PageElement.located(
    By.css("[data-testid='editable-form-save']"),
  ).describedAs("save video"),
  saveStatus: PageElement.located(
    By.css("[data-testid='upsert-video-form-save-status']"),
  ).describedAs("video save status"),
};

const CollectionSearch = {
  ready: PageElement.located(By.css("[data-user-preferences-loaded='true']")).describedAs("saved search preferences"),
  field: PageElement.located(By.css("[data-testid='MovieSearchField']")).describedAs("movie search"),
  result: (title: string) => PageElements.located(By.css("[data-testid^='movie-card-plex-']"))
    .where(Text, includes(title)).first().describedAs(`the Plex result for "${title}"`),
};

const PlexMappings = {
  forGenre: (localGenre: string) => PageElement.located(By.css("[data-testid^='genre-management-plex-']"))
    .of(PageElements.located(By.css("tbody tr")).where(Text, includes(localGenre)).first())
    .describedAs(`Plex mappings for "${localGenre}"`),
  choice: (label: string) => PageElements.located(By.css("[data-testid^='genre-management-plex-menu-'] [role='menuitem']"))
    .where(Text, includes(label)).first().describedAs(`the Plex menu option "${label}"`),
};

const EditPlexMappingsFor = (localGenre: string) =>
  Click.on(PageElement.located(By.css("button")).of(PlexMappings.forGenre(localGenre)));

const OpensGenreManagement = () => Task.where("#actor opens genre management",
  Navigate.to("/administration"),
  Wait.until(GenreSidebarItem, isVisible()),
  Click.on(GenreSidebarItem),
  Wait.until(GenreManagementHeading, isVisible()),
);

const MapsPlexGenre = (plexGenre: string, localGenre: string) =>
  Task.where(`#actor maps Plex genre "${plexGenre}" to "${localGenre}"`,
    EditPlexMappingsFor(localGenre),
    Wait.until(PlexMappings.choice(plexGenre), isEnabled()),
    Click.on(PlexMappings.choice(plexGenre)),
    Wait.until(Text.of(PlexMappings.forGenre(localGenre)), includes(plexGenre)),
  );

const RemovesPlexGenreMapping = (plexGenre: string, localGenre: string) =>
  Task.where(`#actor removes the Plex genre mapping from "${localGenre}"`,
    OpensGenreManagement(),
    EditPlexMappingsFor(localGenre),
    Wait.until(PlexMappings.choice(`Filme · ${plexGenre}`), isEnabled()),
    Click.on(PlexMappings.choice(`Filme · ${plexGenre}`)),
    Wait.until(Text.of(PlexMappings.forGenre(localGenre)), not(includes(plexGenre))),
  );

const SearchesTheCollection = (title: string) => Task.where(`#actor searches the collection for "${title}"`,
  Navigate.to("/"),
  Wait.until(CollectionSearch.ready, isVisible()),
  Clear.theValueOf(CollectionSearch.field),
  Enter.theValue(title).into(CollectionSearch.field),
  Press.the(Key.Enter).in(CollectionSearch.field),
  Wait.upTo(Duration.ofSeconds(15)).until(CollectionSearch.result(title), isVisible()),
);

async function useAdminIdentity(page: Page) {
  await page.route("**/api/auth/session", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        user: { name: "Daniel", email: "d@example.com", image: null },
        expires: "2099-01-01T00:00:00.000Z",
      }),
    });
  });
  await page.context().addCookies([
    {
      name: "movies-e2e-user",
      value: "d@example.com",
      url: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    },
  ]);
}

async function graphqlRequest(page: Page, query: string, variables?: Record<string, unknown>) {
  const response = await page.request.post("/api/graphql-proxy", {
    data: { query, variables },
  });
  if (!response.ok()) {
    throw new Error(`GraphQL request failed with HTTP ${response.status()}: ${await response.text()}`);
  }
  return response.json() as Promise<{
    data?: Record<string, unknown>;
    errors?: Array<{ message?: string }>;
  }>;
}

async function getManagedGenres(page: Page) {
  const result = await graphqlRequest(
    page,
    "{ genresForManagement { id name movieCount } }",
  );
  if (result.errors || !result.data?.genresForManagement) {
    throw new Error(`Could not load genre fixtures: ${JSON.stringify(result.errors)}`);
  }
  return result.data.genresForManagement as Array<{
    id: number;
    name: string;
    movieCount: number;
  }>;
}

async function createMovieForGenre(page: Page, title: string, token: number, genreId: number) {
  const diskid = `R${String(Math.floor((token % 10_000) / 100)).padStart(2, "0")}F1D${String(
    token % 100,
  ).padStart(2, "0")}`;
  const result = await graphqlRequest(
    page,
    `
      mutation SeedMovieForGenreManagement(
        $title: String!,
        $diskid: String!,
        $genreIds: [Int!]
      ) {
        upsertVideoData(
          title: $title,
          diskid: $diskid,
          year: 2024,
          istv: 0,
          lastupdate: "2024-01-02T00:00:00.000Z",
          mediatype: 14,
          owner_id: 1,
          genreIds: $genreIds
        ) { id title }
      }
    `,
    { title, diskid, genreIds: [genreId] },
  );
  if (result.errors || !result.data?.upsertVideoData) {
    throw new Error(`Could not seed the genre movie: ${JSON.stringify(result.errors)}`);
  }
}

const AddsCollectionGenre = (name: string) =>
  Task.where(`#actor adds the collection genre "${name}"`,
    Clear.theValueOf(GenreManagement.addName),
    Enter.theValue(name).into(GenreManagement.addName),
    Click.on(GenreManagement.addGenre),
    Wait.upTo(Duration.ofSeconds(15)).until(
      Text.ofAll(GenreManagement.genreNames),
      contain(name),
    ),
  );

const plexTest = test.extend<{ collectionAdministrator: Actor }>({
  collectionAdministrator: async ({ page, actorCalled }, use) => {
    await useAdminIdentity(page);
    const preferences = await graphqlRequest(
      page,
      "mutation SavePlexGenreSearchPreferences($userName: String!, $filters: String!) { saveUserSearchPreferences(userName: $userName, filters: $filters) }",
      {
        userName: "Daniel",
        filters: JSON.stringify({
          filters: {
            deleteMode: "INCLUDE_DELETED",
            tvSeriesMode: "INCLUDE_TVSERIES",
            filterForFavorites: false,
            filterForWatchAgain: false,
            filterForMediaTypes: [],
            filterForGenres: [],
            includePlex: true,
            randomExcludeDeleted: true,
            stackTvSeasons: false,
          },
          autocompleteEnabled: false,
        }),
      },
    );
    if (preferences.errors) throw new Error(`Could not enable Plex search: ${JSON.stringify(preferences.errors)}`);
    await use(actorCalled("Alex"));
  },
});

test.describe("Genre management", () => {
  plexTest("shows the mapped local genre on a Plex-only search card", async ({ collectionAdministrator }) => {
    const token = Date.now();
    const title = `A Comedy in the Collection (seed ${token})`;
    const localGenre = `Collection Comedy (seed ${token})`;
    const plexGenre = "Komödie";
    const resultGenre = Text.of(CollectionSearch.result(title));

    await collectionAdministrator.attemptsTo(
      OpensGenreManagement(),
      AddsCollectionGenre(localGenre),
      MapsPlexGenre(plexGenre, localGenre),
      SearchesTheCollection(title),
      Ensure.that(resultGenre, includes(localGenre)),
      Ensure.that(resultGenre, not(includes(plexGenre))),
      RemovesPlexGenreMapping(plexGenre, localGenre),
      SearchesTheCollection(title),
      Ensure.that(resultGenre, includes(plexGenre)),
      Ensure.that(resultGenre, not(includes(localGenre))),
    );
  });

  test("configured TMDB genre mapping is applied during metadata refresh", async ({
    actorCalled,
    page,
  }) => {
    const token = Date.now();
    const genreName = `Mapped science fiction (seed ${token})`;
    const movieTitle = `The Configured Genre Test (seed ${token})`;
    const diskid = `R${String(Math.floor((token % 10_000) / 100)).padStart(2, "0")}F1D${String(
      token % 100,
    ).padStart(2, "0")}`;
    const tmdbGenreId = (token % 900_000_000) + 1_000_000_000;
    await useAdminIdentity(page);

    const actor = actorCalled("Alex");
    const createdGenre = await graphqlRequest(
      page,
      "mutation CreateGenreForTmdbMapping($name: String!) { createGenre(name: $name) { id name } }",
      { name: genreName },
    );
    if (createdGenre.errors || !createdGenre.data?.createGenre) {
      throw new Error(`Could not create genre for TMDB mapping: ${JSON.stringify(createdGenre.errors)}`);
    }
    const genre = createdGenre.data.createGenre as { id: number; name: string };

    const assignedMapping = await graphqlRequest(
      page,
      `mutation AssignTmdbGenreForImport(
        $providerKey: String!,
        $label: String!,
        $genreId: Int!
      ) {
        assignProviderGenre(
          provider: "tmdb",
          scope: "movie",
          providerKey: $providerKey,
          label: $label,
          genreId: $genreId
        ) { id }
      }`,
      { providerKey: String(tmdbGenreId), label: "Science Fiction", genreId: genre.id },
    );
    if (assignedMapping.errors || !assignedMapping.data?.assignProviderGenre) {
      throw new Error(`Could not configure TMDB genre mapping: ${JSON.stringify(assignedMapping.errors)}`);
    }

    const createdMovie = await graphqlRequest(
      page,
      `mutation SeedTmdbGenreRefresh(
        $title: String!,
        $diskid: String!,
        $imdbID: String!
      ) {
        upsertVideoData(
          title: $title,
          diskid: $diskid,
          imdbID: $imdbID,
          year: 2024,
          istv: 0,
          lastupdate: "2024-01-02T00:00:00.000Z",
          mediatype: 14,
          owner_id: 1,
          genreIds: []
        ) { id }
      }`,
      { title: movieTitle, diskid, imdbID: "tmdb:movie:603" },
    );
    if (createdMovie.errors || !createdMovie.data?.upsertVideoData) {
      throw new Error(`Could not seed TMDB refresh movie: ${JSON.stringify(createdMovie.errors)}`);
    }
    const movie = createdMovie.data.upsertVideoData as { id: number };

    await page.route("**/api/tmdb/**", async (route) => {
      if (!route.request().url().endsWith("/api/tmdb/movie/603")) {
        await route.continue();
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: 603,
          mediaKind: "movie",
          title: "Matrix",
          originalTitle: "The Matrix",
          overview: "A computer hacker learns about the true nature of reality.",
          releaseDate: "1999-03-31",
          runtime: 136,
          voteAverage: 8.2,
          posterUrl: null,
          backdropUrl: null,
          backdropCandidates: [],
          imdbId: "tt0133093",
          genres: ["Science Fiction"],
          tmdbGenreIds: [tmdbGenreId],
          productionCountries: [],
          directors: [],
          cast: [],
          language: "en-US",
        }),
      });
    });

    await actor.attemptsTo(
      Navigate.to(`/edit/${movie.id}`),
      Wait.upTo(Duration.ofSeconds(15)).until(TmdbRefresh.open, isVisible()),
      Wait.upTo(Duration.ofSeconds(15)).until(
        VideoEditor.tmdbReference,
        isVisible(),
      ),
      Ensure.that(
        Attribute.called("value").of(VideoEditor.tmdbReference),
        equals("tmdb:movie:603"),
      ),
      Click.on(TmdbRefresh.open),
      Wait.upTo(Duration.ofSeconds(15)).until(
        TmdbRefresh.backToSearch,
        isVisible(),
      ),
    );
    await actor.attemptsTo(
      Wait.upTo(Duration.ofSeconds(15)).until(
        Text.of(TmdbRefresh.mappedScienceFiction),
        equals(`Science Fiction -> ${genreName}`),
      ),
      Ensure.that(TmdbRefresh.mappedScienceFiction, not(isEnabled())),
      Ensure.that(TmdbRefresh.manualGenrePicker, not(isPresent())),
      Click.on(TmdbRefresh.applySelectedMetadata),
      Ensure.that(Text.of(VideoEditor.genres), includes(genreName)),
      Ensure.that(VideoEditor.save, isEnabled()),
      Click.on(VideoEditor.save),
      Wait.upTo(Duration.ofSeconds(15)).until(
        Text.of(VideoEditor.saveStatus),
        equals("Alle Änderungen gespeichert"),
      ),
    );

    const persistedMovie = await graphqlRequest(
      page,
      `query TmdbMappedGenreForVideo($id: Int!) {
        videoData(id: $id) {
          videodb_videogenre {
            genre_id
            genre { id name }
          }
        }
      }`,
      { id: movie.id },
    );
    if (persistedMovie.errors || !persistedMovie.data?.videoData) {
      throw new Error(`Could not verify persisted TMDB genre: ${JSON.stringify(persistedMovie.errors)}`);
    }
    const persistedGenres = (persistedMovie.data.videoData as {
      videodb_videogenre: Array<{ genre_id: number; genre: { id: number; name: string } }>;
    }).videodb_videogenre;
    expect(persistedGenres).toContainEqual({
      genre_id: genre.id,
      genre: { id: genre.id, name: genreName },
    });
  });

  test("admin can add and rename genres, see movie counts, and only delete unused genres", async ({
    actorCalled,
    page,
  }) => {
    const token = Date.now();
    const assignedName = `Genre with movie (seed ${token})`;
    const unusedName = `Genre to remove (seed ${token})`;
    const renamedName = `Renamed genre with movie (seed ${token})`;
    const movieTitle = `The Genre Test Collection (seed ${token})`;
    await useAdminIdentity(page);

    const actor = actorCalled("Alex");
    await actor.attemptsTo(
      Navigate.to("/administration"),
      Wait.upTo(Duration.ofSeconds(15)).until(GenreSidebarItem, isVisible()),
      Click.on(GenreSidebarItem),
      Wait.upTo(Duration.ofSeconds(15)).until(GenreManagementHeading, isVisible()),
      Ensure.that(Text.of(GenreManagementHeading), equals("Genreverwaltung")),
    );

    await actor.attemptsTo(AddsCollectionGenre(assignedName), AddsCollectionGenre(unusedName));
    const createdGenres = await getManagedGenres(page);
    const assignedGenre = createdGenres.find((genre) => genre.name === assignedName);
    const unusedGenre = createdGenres.find((genre) => genre.name === unusedName);
    expect(assignedGenre, "genre added through the UI is persisted").toBeDefined();
    expect(unusedGenre, "second genre added through the UI is persisted").toBeDefined();
    if (!assignedGenre || !unusedGenre) throw new Error("Genre creation did not persist.");

    await createMovieForGenre(page, movieTitle, token, assignedGenre.id);
    await actor.attemptsTo(
      Navigate.reloadPage(),
      Click.on(GenreSidebarItem),
      Wait.upTo(Duration.ofSeconds(15)).until(
        Text.of(GenreManagement.movieCount(assignedGenre.id)),
        equals("1"),
      ),
      Ensure.that(GenreManagement.delete(assignedGenre.id), not(isEnabled())),
      Ensure.that(
        Text.of(GenreManagement.movieCount(unusedGenre.id)),
        equals("0"),
      ),
      Ensure.that(GenreManagement.delete(unusedGenre.id), isEnabled()),
      Click.on(GenreManagement.rename(assignedGenre.id)),
      Clear.theValueOf(GenreManagement.editName(assignedGenre.id)),
      Enter.theValue(renamedName).into(GenreManagement.editName(assignedGenre.id)),
      Click.on(GenreManagement.saveRename(assignedGenre.id)),
      Wait.upTo(Duration.ofSeconds(15)).until(
        Text.of(GenreManagement.name(assignedGenre.id)),
        equals(renamedName),
      ),
    );

    const afterRename = await getManagedGenres(page);
    expect(afterRename.find((genre) => genre.id === assignedGenre.id)).toEqual({
      id: assignedGenre.id,
      name: renamedName,
      movieCount: 1,
    });

    const rejectedDelete = await graphqlRequest(
      page,
      "mutation DeleteUsedGenre($id: Int!) { deleteUnusedGenre(id: $id) }",
      { id: assignedGenre.id },
    );
    expect(rejectedDelete.errors?.[0]?.message).toContain(
      "Genres assigned to movies cannot be deleted.",
    );
    expect((await getManagedGenres(page)).some((genre) => genre.id === assignedGenre.id)).toBe(true);

    await actor.attemptsTo(
      Click.on(GenreManagement.delete(unusedGenre.id)),
      Wait.upTo(Duration.ofSeconds(15)).until(
        GenreManagement.name(unusedGenre.id),
        not(isPresent()),
      ),
    );
    expect((await getManagedGenres(page)).some((genre) => genre.id === unusedGenre.id)).toBe(false);
  });
});
