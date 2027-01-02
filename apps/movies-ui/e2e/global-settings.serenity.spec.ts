import { test } from "@serenity-js/playwright-test";
import { Ensure, equals, includes, not } from "@serenity-js/assertions";
import { Check, Duration, TakeNotes, Task, Wait, notes, type Answerable } from "@serenity-js/core";
import { Attribute, By, Click, Cookie, Enter, Navigate, PageElement, Text, Value, isEnabled, isVisible } from "@serenity-js/web";

const plexSettings = PageElement.located(By.css("[data-testid='global-settings-plex']"));
const GlobalSettings = {
  tab: PageElement.located(By.css("[data-testid='administration-sidebar-item-global-settings']"))
    .describedAs("Global settings"),
  interval: PageElement.located(By.css("input[type='number']")).of(plexSettings)
    .describedAs("Plex index refresh interval"),
  save: PageElement.located(By.css("button[type='submit']")).of(plexSettings)
    .describedAs("Save settings"),
  refresh: PageElement.located(By.css("[data-testid='global-settings-plex-refresh']"))
    .describedAs("refresh Plex index now"),
  message: PageElement.located(By.css("[data-testid='global-settings-message']"))
    .describedAs("global settings feedback"),
  refreshState: PageElement.located(By.css("[data-testid='global-settings-refresh-state']"))
    .describedAs("Plex index refresh state"),
  lastRefresh: PageElement.located(By.css("[data-testid='global-settings-last-refresh']"))
    .describedAs("last Plex index refresh"),
};

const RefreshInterval = Value.of(GlobalSettings.interval);
const SettingsNotes = notes<{ originalInterval: string; newInterval: string }>();

const UseAdministratorAccount = () => Task.where("#actor uses the administrator test account",
  Cookie.set({
    name: "movies-e2e-user",
    value: "d@example.com",
    domain: new URL(process.env.E2E_BASE_URL ?? "http://localhost:3000").hostname,
    path: "/",
  }),
);

const SelectGlobalSettings = () => Task.where("#actor selects global settings",
  Wait.upTo(Duration.ofSeconds(15)).until(GlobalSettings.tab, isVisible()),
  Click.on(GlobalSettings.tab),
  Wait.upTo(Duration.ofSeconds(15)).until(GlobalSettings.interval, isEnabled()),
);

const OpenGlobalSettings = () => Task.where("#actor opens global settings in Administration",
  Navigate.to("/administration"),
  SelectGlobalSettings(),
);

const ReloadGlobalSettings = () => Task.where("#actor reloads the page and returns to global settings",
  Navigate.reloadPage(),
  SelectGlobalSettings(),
);

const RememberRefreshIntervals = () => Task.where("#actor remembers the original interval and chooses a different one",
  SettingsNotes.set("originalInterval", RefreshInterval),
  SettingsNotes.set("newInterval", SettingsNotes.get("originalInterval").as((original) => original === "12" ? "17" : "12")),
);

const SetPlexRefreshInterval = (minutes: Answerable<string>) => Task.where("#actor saves the Plex index refresh interval",
  Enter.theValue(minutes).into(GlobalSettings.interval),
  Click.on(GlobalSettings.save),
  Wait.upTo(Duration.ofSeconds(15)).until(Attribute.called("data-state").of(GlobalSettings.message), equals("saved")),
);

const RefreshPlexIndexNow = () => Task.where("#actor refreshes the Plex index immediately",
  Click.on(GlobalSettings.refresh),
  Wait.upTo(Duration.ofSeconds(15)).until(GlobalSettings.refreshState, isVisible()),
  Wait.upTo(Duration.ofSeconds(15)).until(GlobalSettings.lastRefresh, isVisible()),
  Ensure.that(Text.of(GlobalSettings.lastRefresh), not(includes("Never"))),
);

const RestoreOriginalRefreshInterval = () => Task.where("#actor restores the original Plex refresh interval",
  OpenGlobalSettings(),
  Check.whether(RefreshInterval, not(equals(SettingsNotes.get("originalInterval"))))
    .andIfSo(SetPlexRefreshInterval(SettingsNotes.get("originalInterval"))),
);

test("an administrator's global Plex refresh interval survives a page reload", async ({ actorCalled }) => {
  const administrator = actorCalled("Alex").whoCan(TakeNotes.usingAnEmptyNotepad());
  await administrator.attemptsTo(UseAdministratorAccount(), OpenGlobalSettings(), RememberRefreshIntervals());

  try {
    await administrator.attemptsTo(
      SetPlexRefreshInterval(SettingsNotes.get("newInterval")),
      ReloadGlobalSettings(),
      Ensure.that(RefreshInterval, equals(SettingsNotes.get("newInterval"))),
      RefreshPlexIndexNow(),
    );
  } finally {
    await administrator.attemptsTo(RestoreOriginalRefreshInterval());
  }
});
