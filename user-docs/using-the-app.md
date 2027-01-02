# Using Nx Movies DB

Nx Movies DB is a web app for keeping and browsing a personal movie and TV
collection. Sign in with an account that an administrator has enabled. The
navigation labels shown below are in German: **Filmsuche** (collection search),
**Gesehene Filme** (viewing history), **Film hinzufügen** (add an entry), and
**Info** (deployment version). Administrators also see **Administration**, where
they can manage access and the collection's genres.

If you cannot sign in, ask an administrator to enable the email address attached
to your OAuth account. Having a Google or GitHub account alone does not grant
access.

![Signed-out screen with the Sign In button](assets/sign-in.png)

## Find movies

On **Filmsuche** (collection search), enter a title or other search text and
submit the search.
When suggestions are enabled, you can select a suggestion to go directly to
matching results. Scroll down to load more results. Use the random-pick control
when you want a movie suggestion instead of searching for a specific title.

Open the filter panel to narrow results by media type, genre, TV series, deleted
status, favorites, or watch-again status. You can also choose whether deleted
entries are excluded from random picks and whether TV seasons are grouped
together. Filter settings and the autocomplete choice are saved to your
account and follow you across browsers. Search text is not saved as an account
preference and remains in the current browser tab. See
[Search filters and preferences](filters.md) for details.

If the administrator has connected a Plex Media Server, turn on **Include
Plex** in the filter panel to search its library alongside your collection.
When a title exists in both places, it appears once as a collection result with
a Plex indicator. Titles found only in Plex appear as separate results. Plex
search uses the same text entered in the collection search; selecting a
suggestion takes you to the combined results.

When search results are available, use the export action to download those
results as a CSV file.

## Read and update an entry

Open a movie card's details to see its full entry, then choose the edit action
to update it. Entries can include a title, subtitle, year,
media type, genres, disk or file information, and additional metadata.

On a new entry or while editing, the TMDB lookup can search for a movie or TV
series and bring matching metadata into the form. Review the selected result
before applying it, then save the form. TMDB lookup requires an administrator to
configure a read access token; without it, you can enter details manually.

## Add an entry

Choose **Film hinzufügen** (add an entry) and fill in at least the title and the applicable
collection details. You can use TMDB lookup if it is configured, or complete the
form manually. Save the entry, then return to the search page to find it in your
collection.

## Track viewing and personal picks

Movie cards let you mark a title as a favorite or as something to watch again.
Those two flags are personal to your account and can be used as search filters.

Use the seen-date control on a card to record when you watched a title; you can
select today or choose a date. Visit **Gesehene Filme** to review viewing
history, filter it by a date range, or remove a recorded seen date. Removing a
seen date changes viewing history; it does not delete the movie from the
collection.

## Deleted entries

Deleted entries can be included, excluded, or shown separately using the search
filters. “Deleted” means the entry is marked deleted, not that its record has
been erased. Removing a seen date only changes viewing history and does not
delete the collection entry.

## Manage users (administrators)

Administrators can open **Administration** from the navigation menu. Its
**Users** sidebar section contains the user-management table, which shows each
account's access level and collection counts: entries owned, favorites,
watch-again marks, and seen-history records.

Use the form to allow an email address to sign in. New accounts receive normal
**User** access. Administrators can promote an account to **Admin**, return it
to **User**, or **Revoke** access. Revoking access keeps the user's database
record and history but prevents the account from using the app. An administrator
cannot remove their own administrator access.

## Manage genres (administrators)

The **Genres** section of **Administration** lets administrators maintain the
local genre catalog used by the collection. Add a genre by entering its name,
or rename an existing genre. Renaming keeps its existing movie assignments.

The table shows how many movies use each genre. A genre can be deleted only
when its movie count is zero; genres assigned to one or more movies cannot be
deleted. This keeps existing collection assignments intact.

### Map TMDB genres

Each local genre can be linked to a TMDB genre separately for movies and TV
series. In the genre table, use the mapping control in that genre's **TMDB**
column, then choose a genre from the **Movies** or **TV** catalog. The mapping
uses TMDB's genre ID, so it continues to work even if the displayed genre name
differs from your local name. The count beside a TMDB genre shows how many local
genres currently use that mapping. Use the control again to remove a mapping.

When you import or refresh metadata from TMDB, configured mappings automatically
select the corresponding local genres for the matching media type. TMDB genres
without a mapping are left available for you to choose manually in the metadata
review panel. That manual choice applies only to the current import or refresh;
it does not create or change a mapping.

## Global settings (administrators)

The **Global settings** section of **Administration** controls the Plex index
refresh used for matching collection entries with the Plex library. Set the
refresh interval in whole minutes from **1 to 1,440** (the default is **5
minutes**) and save it to apply the setting.

The app starts a Plex index refresh shortly after the UI server starts and then
refreshes at the configured interval. If an automatic refresh fails, the next
automatic attempt waits for that interval; an administrator can also choose
**Refresh Plex index now** to retry immediately. A manual refresh is unavailable
while an automatic refresh is already running.

The panel shows whether a refresh is in progress, the time and duration of the
last successful refresh, and when the next refresh is planned. If Plex is not
configured or no refresh has succeeded yet, the corresponding fields show that
state instead.

The Administration menu item is shown only to administrators. Opening
`/administration` directly does not grant access; non-admin users receive an
access-denied message. The old `/users` route has been removed.

## First-time setup

Administrators configuring an installation can start with
[Configuration](configuration.md). The linked
[Docker quick-start proposal](docker-quickstart-proposal.md) has not yet been
validated as a supported installation path.
