import { expect, type Page } from "@playwright/test";
import { test } from "@serenity-js/playwright-test";
import { Ensure, equals, includes, isPresent, not } from "@serenity-js/assertions";
import { Duration, Task, Wait } from "@serenity-js/core";
import {
  Attribute,
  By,
  Click,
  Enter,
  Key,
  Navigate,
  PageElement,
  Press,
  Scroll,
  Text,
  isVisible,
} from "@serenity-js/web";

const Collection = {
  preferencesLoaded: PageElement.located(By.css("[data-user-preferences-loaded='true']"))
    .describedAs("saved search preferences"),
  searchField: PageElement.located(By.css("[data-testid='MovieSearchField']"))
    .describedAs("collection search"),
  filterButton: PageElement.located(By.css("[data-testid='FilterDrawer']"))
    .describedAs("collection filters"),
  stackPreference: PageElement.located(By.css("[data-testid='stack-tv-seasons-switch']"))
    .describedAs("TV season stacking preference"),
  selectedStackPreference: PageElement.located(
    By.css("[data-testid='stack-tv-seasons-switch'][data-selected='true']"),
  ).describedAs("enabled TV season stacking preference"),
  applyFilters: PageElement.located(By.css("[data-testid='filter-drawer-apply']"))
    .describedAs("apply filter settings"),
  stack: PageElement.located(By.css("[data-testid='series-stack']"))
    .describedAs("stacked TV series"),
  stackToggle: PageElement.located(By.css("[data-testid='series-stack'] [data-testid='series-stack-toggle']"))
    .describedAs("series stack toggle"),
  seasons: PageElement.located(By.css("[data-testid='series-stack-seasons']"))
    .describedAs("revealed TV seasons"),
  seasonCard: (id: string) => PageElement.located(
    By.css(`[data-testid='movie-card-${id}']`),
  ).describedAs(`TV season ${id}`),
  seasonToggle: (id: string) => PageElement.located(
    By.css(`[data-testid='movie-card-${id}'] [data-testid='series-stack-toggle']`),
  ).describedAs(`stack toggle on TV season ${id}`),
  stackToggleOnPage: PageElement.located(By.css("[data-testid='series-stack-toggle']"))
    .describedAs("series stack toggle"),
};

const SearchesFor = (title: string) =>
  Task.where(`#actor searches the collection for "${title}"`,
    Enter.theValue(title).into(Collection.searchField),
  );

const SubmitsCollectionSearch = () =>
  Task.where("#actor submits the collection search",
    Press.the(Key.Enter).in(Collection.searchField),
  );

const OpensCollectionFilters = () =>
  Task.where("#actor opens the collection filters",
    Click.on(Collection.filterButton),
  );

const DisablesSeasonStacking = () =>
  Task.where("#actor disables TV season stacking",
    Click.on(Collection.stackPreference),
    Click.on(Collection.applyFilters),
  );

const defaultSearchFilters = {
  deleteMode: "INCLUDE_DELETED",
  tvSeriesMode: "INCLUDE_TVSERIES",
  filterForFavorites: false,
  filterForWatchAgain: false,
  filterForMediaTypes: [],
  filterForGenres: [],
  includePlex: false,
  randomExcludeDeleted: true,
};

async function setSearchPreferences(page: Page, stackTvSeasons?: boolean) {
  const filters = { ...defaultSearchFilters, ...(stackTvSeasons === undefined ? {} : { stackTvSeasons }) };
  const response = await page.request.post("/api/graphql-proxy", {
    data: {
      query: `
        mutation SaveSearchPreferences($userName: String!, $filters: String!) {
          saveUserSearchPreferences(userName: $userName, filters: $filters)
        }
      `,
      variables: {
        userName: "Tester",
        filters: JSON.stringify({ filters, autocompleteEnabled: false }),
      },
    },
  });
  if (!response.ok()) throw new Error(`Failed to save collection search preferences: HTTP ${response.status()}`);
  const body = await response.json();
  if (body.errors) throw new Error(`Could not save collection search preferences: ${JSON.stringify(body.errors)}`);
}

async function readSearchPreferences(page: Page): Promise<{ filters: Record<string, unknown>; autocompleteEnabled: boolean } | undefined> {
  const response = await page.request.post("/api/graphql-proxy", {
    data: {
      query: `
        query UserSearchPreferences($userName: String!) {
          userSearchPreferences(userName: $userName)
        }
      `,
      variables: { userName: "Tester" },
    },
  });
  if (!response.ok()) throw new Error(`Failed to read collection search preferences: HTTP ${response.status()}`);
  const body = await response.json();
  if (body.errors) throw new Error(`Could not read collection search preferences: ${JSON.stringify(body.errors)}`);
  const value = body.data?.userSearchPreferences;
  return value ? JSON.parse(value) : undefined;
}

async function addTvSeasonToCollection(page: Page, {
  title,
  subtitle,
  diskId,
}: {
  title: string;
  subtitle: string;
  diskId: string;
}): Promise<string> {
  const response = await page.request.post("/api/graphql-proxy", {
    data: {
      query: `
        mutation SeedTvSeason(
          $title: String!,
          $subtitle: String!,
          $diskid: String!,
          $year: Int!,
          $istv: Int!,
          $lastupdate: DateTime!,
          $mediatype: Int!,
          $owner_id: Int!
        ) {
          upsertVideoData(
            title: $title,
            subtitle: $subtitle,
            diskid: $diskid,
            year: $year,
            istv: $istv,
            lastupdate: $lastupdate,
            mediatype: $mediatype,
            owner_id: $owner_id
          ) {
            id
          }
        }
      `,
      variables: {
        title,
        subtitle,
        diskid: diskId,
        year: 2022,
        istv: 1,
        lastupdate: "2024-01-02T00:00:00.000Z",
        mediatype: 14,
        owner_id: 1,
      },
    },
  });

  if (!response.ok()) {
    throw new Error(
      `Failed to seed "${subtitle}" for "${title}" (HTTP ${response.status()}): ${await response.text()}`,
    );
  }
  const body = await response.json();
  const id = body.data?.upsertVideoData?.id;
  if (body.errors || id === undefined || id === null) {
    throw new Error(`Could not seed TV season: ${JSON.stringify(body.errors)}`);
  }

  return String(id);
}

async function seedSeries(page: Page, token: number) {
  const title = `The Meridian Archives (seed ${token})`;
  const seasons: string[] = [];
  const diskToken = token % 10_000;
  const diskPrefix = String(Math.floor(diskToken / 100)).padStart(2, "0");
  const diskSuffix = String(diskToken % 100).padStart(2, "0");
  for (const season of [1, 2, 3]) {
    seasons.push(await addTvSeasonToCollection(page, {
      title,
      subtitle: `Season ${season}`,
      diskId: `R${diskPrefix}F${season}D${diskSuffix}`,
    }));
  }

  return { title, seasons };
}

/**
 * Coverage dimensions:
 * - preference: default enabled / explicitly disabled
 * - presentation: stacked / individual season cards
 * Constraint: expansion is only available when stacking is enabled.
 */
test.describe("TV season collection stacking", () => {
  test("reveals all seasons from the default stack and collapses from a season card", async ({ actorCalled, page }) => {
    const { title, seasons } = await seedSeries(page, Date.now());
    // Omit stackTvSeasons to exercise the app's default-on migration for new preferences.
    await setSearchPreferences(page);
    const actor = actorCalled("Riley");

    await actor.attemptsTo(
      Navigate.to("/"),
      Wait.until(Collection.searchField, isVisible()),
      Wait.until(Collection.preferencesLoaded, isVisible()),
      SearchesFor(title),
      SubmitsCollectionSearch(),
      Wait.upTo(Duration.ofSeconds(10)).until(Collection.stackToggle, isVisible()),
      Ensure.that(Text.of(Collection.stackToggle), equals("3")),
      Ensure.that(Attribute.called("aria-pressed").of(Collection.stackToggle), equals("false")),
      Click.on(Collection.stackToggle),
      Scroll.to(Collection.seasonCard(seasons[1])),
      Wait.upTo(Duration.ofSeconds(10)).until(Collection.seasonCard(seasons[1]), isVisible()),
      Ensure.that(Attribute.called("aria-hidden").of(Collection.seasons), equals("false")),
      Ensure.that(Text.of(Collection.seasons), includes("Season 2")),
      Ensure.that(Text.of(Collection.seasons), includes("Season 3")),
      Scroll.to(Collection.seasonToggle(seasons[2])),
      Click.on(Collection.seasonToggle(seasons[2])),
      Ensure.that(Attribute.called("aria-hidden").of(Collection.seasons), equals("true")),
      Ensure.that(Attribute.called("aria-pressed").of(Collection.stackToggle), equals("false")),
    );
  });

  test("shows seasons individually when stacking is disabled and remembers the choice", async ({ actorCalled, page }) => {
    const { title, seasons } = await seedSeries(page, Date.now() + 1);
    await setSearchPreferences(page);
    const actor = actorCalled("Jordan");

    await actor.attemptsTo(
      Navigate.to("/"),
      Wait.until(Collection.searchField, isVisible()),
      Wait.until(Collection.preferencesLoaded, isVisible()),
      SearchesFor(title),
      SubmitsCollectionSearch(),
      Wait.upTo(Duration.ofSeconds(10)).until(Collection.stackToggle, isVisible()),
      OpensCollectionFilters(),
      Wait.upTo(Duration.ofSeconds(5)).until(Collection.stackPreference, isVisible()),
      DisablesSeasonStacking(),
      Scroll.to(Collection.seasonCard(seasons[0])),
      Wait.upTo(Duration.ofSeconds(10)).until(Collection.seasonCard(seasons[0]), isVisible()),
      Scroll.to(Collection.seasonCard(seasons[1])),
      Wait.upTo(Duration.ofSeconds(10)).until(Collection.seasonCard(seasons[1]), isVisible()),
      Scroll.to(Collection.seasonCard(seasons[2])),
      Wait.upTo(Duration.ofSeconds(10)).until(Collection.seasonCard(seasons[2]), isVisible()),
      Ensure.that(Collection.stackToggleOnPage, not(isPresent())),
    );

    // Verify the database-backed setting, not a browser-local copy.
    await expect.poll(async () => (await readSearchPreferences(page))?.filters.stackTvSeasons).toBe(false);
    await page.reload();
    await actor.attemptsTo(
      Wait.until(Collection.searchField, isVisible()),
      Wait.until(Collection.preferencesLoaded, isVisible()),
    );
    await actor.attemptsTo(
      OpensCollectionFilters(),
      Wait.upTo(Duration.ofSeconds(5)).until(Collection.stackPreference, isVisible()),
      Ensure.that(Collection.selectedStackPreference, not(isPresent())),
    );
  });
});
