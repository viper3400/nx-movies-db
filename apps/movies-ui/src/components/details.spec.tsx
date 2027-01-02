/** @jest-environment jsdom */
import "@testing-library/jest-dom";
import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { DetailsComponent } from "./details";

jest.mock("../app/services/actions/getMoviesById", () => ({ getMoviesById: jest.fn() }));
jest.mock("../app/services/actions/getMovies", () => ({ getPlexMatchesWhenReady: jest.fn() }));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock("../hooks", () => ({
  useAppBasePath: () => ({ appBasePath: "/collection", imageBaseUrl: "", posterImageBaseUrl: "" }),
  useSeenDates: () => ({
    loadSeenDatesForMovie: jest.fn(), setUserSeenDateForMovie: jest.fn(), deleteUserSeenDateForMovie: jest.fn(),
  }),
  useUserFlags: () => ({ loadUserFlagsForMovie: jest.fn(), updateUserFlagsForMovie: jest.fn() }),
}));
jest.mock("@heroui/react", () => ({ Input: () => null, Label: () => null, TextField: () => null }));
jest.mock("@nx-movies-db/shared-ui", () => ({
  MovieCard: ({ editUrl, editActionLabel }: { editUrl: string; editActionLabel?: string }) => (
    <div data-testid="movie-card" data-edit-url={editUrl} data-action={editActionLabel} />
  ),
}));

describe("Plex details Create action", () => {
  beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id: "42020", title: "Arrival & Beyond", istv: false, tmdbId: "329865" }),
    });
  });

  it("navigates to a base-path-aware new-entry URL with TMDB ID, kind, and title", async () => {
    render(<DetailsComponent id="plex-42020" userName="tester" />);

    await waitFor(() => expect(screen.getByTestId("movie-card")).toHaveAttribute(
      "data-edit-url",
      "/collection/edit/new?title=Arrival%20%26%20Beyond&mediaKind=movie&tmdbId=329865",
    ));
    expect(screen.getByTestId("movie-card")).toHaveAttribute("data-action", "Create");
  });
});
