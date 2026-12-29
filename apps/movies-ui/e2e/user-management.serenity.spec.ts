import { test } from "@serenity-js/playwright-test";
import { Ensure, equals, isPresent, not } from "@serenity-js/assertions";
import { By, Click, Navigate, PageElement, Text, isVisible } from "@serenity-js/web";
import { Duration, Wait } from "@serenity-js/core";

const AdministrationMenuItem = PageElement.located(
  By.css("a[href='/administration']"),
).describedAs("administration menu item");

const NavigationMenuToggle = PageElement.located(
  By.css("[data-testid='navbar-menu-toggle']"),
).describedAs("navigation menu button");

const UserManagementHeading = PageElement.located(
  By.css("main h1"),
).describedAs("user management heading");

const UsersSidebarItem = PageElement.located(
  By.css("main aside nav button[aria-current='page']"),
).describedAs("selected users sidebar item");

const AccessDeniedMessage = PageElement.located(
  By.css("main p"),
).describedAs("user management access message");

const AdminFixtureRow = PageElement.located(
  By.css("[data-testid='user-management-row-3']"),
).describedAs("admin test account in the user list");

async function useTestIdentity(page: import("@playwright/test").Page, email: string) {
  const name = email === "d@example.com" ? "Daniel" : "Tester";
  // Simulate the external NextAuth session endpoint; app permissions still come
  // from the test-mode session selector and the real user-management API.
  await page.route("**/api/auth/session", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        user: { name, email, image: null },
        expires: "2099-01-01T00:00:00.000Z",
      }),
    });
  });
  await page.context().addCookies([
    {
      name: "movies-e2e-user",
      value: email,
      url: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    },
  ]);
}

test.describe("User management access", () => {
  test("admin can see and open user management", async ({ actorCalled, page }) => {
    await useTestIdentity(page, "d@example.com");
    const actor = actorCalled("Alex");

    await actor.attemptsTo(
      Navigate.to("/"),
      Click.on(NavigationMenuToggle),
      Wait.upTo(Duration.ofSeconds(10)).until(AdministrationMenuItem, isVisible()),
      Ensure.that(Text.of(AdministrationMenuItem), equals("Administration")),
      Navigate.to("/administration"),
      Wait.upTo(Duration.ofSeconds(15)).until(UserManagementHeading, isVisible()),
      Ensure.that(Text.of(UserManagementHeading), equals("Benutzerverwaltung")),
      Wait.upTo(Duration.ofSeconds(10)).until(UsersSidebarItem, isVisible()),
      Ensure.that(Text.of(UsersSidebarItem), equals("Benutzer")),
      Wait.upTo(Duration.ofSeconds(15)).until(AdminFixtureRow, isVisible()),
      Ensure.that(Text.of(AdminFixtureRow), equals("Daniel")),
    );
  });

  test("normal user cannot see the menu item or manage users directly", async ({
    actorCalled,
    page,
  }) => {
    await useTestIdentity(page, "tester@example.com");
    const actor = actorCalled("Sam");

    await actor.attemptsTo(
      Navigate.to("/"),
      Click.on(NavigationMenuToggle),
      Wait.upTo(Duration.ofSeconds(10)).until(AdministrationMenuItem, not(isPresent())),
      Navigate.to("/administration"),
      Wait.upTo(Duration.ofSeconds(10)).until(AccessDeniedMessage, isVisible()),
      Ensure.that(
        Text.of(AccessDeniedMessage),
        equals("Du hast keine Berechtigung, Benutzer zu verwalten."),
      ),
    );
  });
});
