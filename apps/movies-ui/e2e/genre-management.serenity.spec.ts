import { expect, type Page } from "@playwright/test";
import { test } from "@serenity-js/playwright-test";
import { Ensure, equals } from "@serenity-js/assertions";
import { Duration, Wait } from "@serenity-js/core";
import { By, Click, Navigate, PageElement, Text, isVisible } from "@serenity-js/web";

const GenreSidebarItem = PageElement.located(
  By.css("[data-testid='administration-sidebar-item-genres']"),
).describedAs("genres administration section");

const GenreManagementHeading = PageElement.located(
  By.css("main h1"),
).describedAs("genre management heading");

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

async function addGenreInUi(page: Page, name: string) {
  await page.getByTestId("genre-management-add-input").fill(name);
  await page.getByTestId("genre-management-add-button").click();
  await expect(
    page.locator("[data-testid^='genre-management-row-']").filter({ hasText: name }),
  ).toBeVisible();
}

function rowForGenre(page: Page, id: number) {
  return page.getByTestId(`genre-management-row-${id}`).locator("xpath=ancestor::tr");
}

test.describe("Genre management", () => {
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

    await addGenreInUi(page, assignedName);
    await addGenreInUi(page, unusedName);
    const createdGenres = await getManagedGenres(page);
    const assignedGenre = createdGenres.find((genre) => genre.name === assignedName);
    const unusedGenre = createdGenres.find((genre) => genre.name === unusedName);
    expect(assignedGenre, "genre added through the UI is persisted").toBeDefined();
    expect(unusedGenre, "second genre added through the UI is persisted").toBeDefined();
    if (!assignedGenre || !unusedGenre) throw new Error("Genre creation did not persist.");

    await createMovieForGenre(page, movieTitle, token, assignedGenre.id);
    await page.reload();
    await page.getByTestId("administration-sidebar-item-genres").click();

    await expect(rowForGenre(page, assignedGenre.id).locator("td").nth(1)).toHaveText("1");
    await expect(page.getByTestId(`genre-management-delete-${assignedGenre.id}`)).toBeDisabled();
    await expect(rowForGenre(page, unusedGenre.id).locator("td").nth(1)).toHaveText("0");
    await expect(page.getByTestId(`genre-management-delete-${unusedGenre.id}`)).toBeEnabled();

    await page.getByTestId(`genre-management-rename-${assignedGenre.id}`).click();
    await page.getByTestId(`genre-management-edit-input-${assignedGenre.id}`).fill(renamedName);
    await page.getByTestId(`genre-management-save-${assignedGenre.id}`).click();
    await expect(page.getByTestId(`genre-management-row-${assignedGenre.id}`)).toHaveText(
      renamedName,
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

    await page.getByTestId(`genre-management-delete-${unusedGenre.id}`).click();
    await expect(page.getByTestId(`genre-management-row-${unusedGenre.id}`)).toHaveCount(0);
    expect((await getManagedGenres(page)).some((genre) => genre.id === unusedGenre.id)).toBe(false);
  });
});
