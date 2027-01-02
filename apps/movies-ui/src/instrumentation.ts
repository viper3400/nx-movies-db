export function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    if (!process.env.PLEX_URL?.trim() || !process.env.PLEX_TOKEN?.trim()) return;

    void import("./lib/plex-matching.server")
      .then(({ warmPlexIndex }) => warmPlexIndex())
      .catch(() => {
        // Startup must remain independent of Plex availability.
      });
  }
}
