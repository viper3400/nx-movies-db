const PLEX_STARTUP_WARMUP_DELAY_MS = 10_000;

export function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    if (!process.env.PLEX_URL?.trim() || !process.env.PLEX_TOKEN?.trim()) return;

    setTimeout(() => {
      void import("./lib/plex-matching.server")
        .then(({ warmPlexIndex }) => warmPlexIndex())
        .catch(() => {
          // Startup must remain independent of Plex availability.
        });
    }, PLEX_STARTUP_WARMUP_DELAY_MS);
  }
}
