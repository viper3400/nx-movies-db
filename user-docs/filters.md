# Search filters and preferences

Open the filter panel next to the movie search to narrow the collection. Changes
are applied to the next search and saved automatically for the signed-in user.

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

## Where preferences are saved

Filter panel settings and the autocomplete choice are saved in the application
database for your signed-in user. They are restored when you sign in again, so
they follow your account across browsers and devices. They are saved
automatically when changed; there is no separate save button.

The search text itself is not a saved user preference. It is kept in the current
browser tab only.

If you used an older version that saved filters in browser storage, those
settings are copied into your user preferences the first time the updated app
loads them. After that, the database preference is used.
