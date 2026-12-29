# Using Nx Movies DB

Nx Movies DB is a web app for keeping and browsing a personal movie and TV
collection. Sign in with an enabled OAuth account to use the collection. The
main navigation takes you to **Filmsuche** (collection search), **Gesehene
Filme** (viewing history), **Film hinzufügen** (create a collection entry), and
**Info** (deployment version). Administrators also see **Administration**, where
they can manage app access and the genres in their collection.

## Find movies

On **Filmsuche**, enter a title or other search text and submit the search.
When suggestions are enabled, you can select a suggestion to go directly to
matching results. Scroll down to load more results. Use the random-pick control
when you want a movie suggestion instead of searching for a specific title.

Open the filter panel to narrow results by media type, genre, TV series, deleted
status, favorites, or watch-again status. You can also choose whether deleted
entries are excluded from random picks and whether TV seasons are grouped
together. These filter settings and the autocomplete choice are saved for your
signed-in account; search text is kept only in the current browser tab. See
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

Select a movie card's details action to open its details. Choose the edit action
to update the collection entry. Entries can include a title, subtitle, year,
media type, genres, disk or file information, and additional metadata.

On a new entry or while editing, the TMDB lookup can search for a movie or TV
series and bring matching metadata into the form. Review the selected result
before applying it, then save the form. TMDB lookup requires an administrator to
configure a read access token; without it, you can enter details manually.

## Add an entry

Choose **Film hinzufügen** and fill in at least the title and the applicable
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
filters. A deleted entry is still a collection record; removing a seen date
only changes viewing history and does not delete the movie.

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

The Administration menu item is shown only to administrators. Opening
`/administration` directly does not grant access; non-admin users receive an
access-denied message. The old `/users` route has been removed.

## First-time setup

For a local installation from the published Docker images, see the
[Docker quick-start proposal](docker-quickstart-proposal.md). It explains
OAuth access and how to add the first collection entry.
