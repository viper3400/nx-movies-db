# Search filters and preferences

Open the filter panel next to **Filmsuche** (collection search) to narrow the
collection. Filter changes are saved automatically for the signed-in user.
Applying a change updates the current search when there is an active search;
after a random pick, changing filters clears the results instead. See below for
the random-pick behavior.

## Filter panel

| Setting | What it does |
| --- | --- |
| **Favorites** | Show only movies you have marked as favorites. This is specific to your user account. |
| **Watch again** | Show only movies you have marked as “watch again.” This is also specific to your account. |
| **Media type** | Limit results to one or more selected media types. With no selection, all media types are included. |
| **Genre** | Limit results to movies matching one or more selected genres. With no selection, all genres are included. |
| **TV series** | Choose whether to include TV series, exclude them, or show only TV series. |
| **Deleted movies** | Choose whether deleted movies are included, excluded, or shown on their own. |
| **Exclude deleted from random picks** | Keep deleted movies out of random results. This preference only changes random picks; it does not change ordinary searches. |
| **Stack TV seasons** | Group seasons of the same TV series together in the results. This changes how results are displayed, not which movies match. |
| **Include Plex** | Include matches from the configured Plex library in search results and autocomplete suggestions. Collection matches are merged with their Plex match; Plex-only titles are shown as separate results. This option is available only when Plex is configured by the administrator. |

The autocomplete control beside the search field turns search suggestions on or
off.

## How filters affect searches

- Selected media types and genres narrow results. With no selections, those
  categories do not limit results.
- The TV-series and deleted-entry controls each offer include, exclude, and
  only modes.
- Random picks clear the search text but continue to use the active filters.
  **Exclude deleted from random picks** can exclude deleted entries from random
  results even when ordinary searches include them.
- **Stack TV seasons** changes result presentation; it does not change which
  entries match.
- Submitting an empty search is a way to browse using filters alone.

## Where preferences are saved

Filter panel settings and the autocomplete choice are saved in the application
database for your signed-in user. They are restored when you sign in again, so
they follow your account across browsers and devices. They are saved
automatically when changed; there is no separate save button.

The search text itself is not a saved user preference. It is kept in the current
browser tab only.

If you used an older version that saved filters in browser storage, those
settings may be copied into your user preferences when the updated app loads
them. After that, the account preference is used.
