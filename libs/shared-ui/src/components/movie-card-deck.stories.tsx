import type { Meta, StoryObj } from "@storybook/react-vite";
import { MovieCardDeck } from "./movie-card-deck";
import { expect, userEvent, waitFor, within } from "storybook/test";

const meta: Meta<typeof MovieCardDeck> = {
  component: MovieCardDeck,
  title: "MovieCardDeck",
};
export default meta;

type Story = StoryObj<typeof MovieCardDeck>;

const imagePlaceholderUrl = "https://placehold.co/120x180";
export const Default: Story = {
  args: {
    items: [
      {
        type: "movie",
        movie: {
          id: "1",
          title: "Inception",
          subtitle: "Your mind is the scene of the crime.",
          plot: "A thief who steals corporate secrets through the use of dream-sharing technology is given the inverse task of planting an idea into the mind of a C.E.O.",
          genres: ["Action", "Sci-Fi"],
          mediaType: "Movie",
          istv: false,
          ownerid: 123,
          diskid: "D001",
        },
      },
      {
        type: "movie",
        movie: {
          id: "2",
          title: "The Dark Knight",
          subtitle: "Why so serious?",
          plot: "When the menace known as the Joker emerges from his mysterious past, he wreaks havoc and chaos on the people of Gotham.",
          genres: ["Action", "Drama"],
          mediaType: "Movie",
          istv: false,
          ownerid: 123,
          diskid: "D002",
        },
      },
      {
        type: "movie",
        movie: {
          id: "3",
          title: "Interstellar",
          subtitle: "Mankind was born on Earth. It was never meant to die here.",
          plot: "A team of explorers travel through a wormhole in space in an attempt to ensure humanity's survival.",
          genres: ["Adventure", "Drama", "Sci-Fi"],
          mediaType: "Movie",
          istv: false,
          ownerid: 123,
          diskid: "D003",
        },
      },
    ],
    imageBaseUrl: "",
    getImageUrl: () => "https://placehold.co/120x180",
    getDetailsUrl: (movie) => `/movies/details/${movie.id}`,
    loadSeenDatesForMovie: async (movieId: string) => {
      return ["2025-04-01", "2025-04-15"];
    },
    loadUserFlagsForMovie: async (movieId: string) => {
      return { movieId, isFavorite: false, isWatchAgain: true };
    },
    updateFlagsForMovie: async (flags) => {
      console.log("Updated flags:", flags);
    },
    setUserSeenDateForMovie: async (movieId, date) => {
      console.log(`Set seen date for movie ${movieId}:`, date);
    },
    deleteUserSeenDateForMovie: async (movieId, date) => {
      console.log(`Deleted seen date for movie ${movieId}:`, date);
    },
    movieCardLangResources: {
      seenTodayLabel: "Seen Today",
      chooseDateLabel: "Choose Date",
      deletedEntryLabel: "Deleted Entry",
      editLabel: "Edit",
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.findByText("Inception")).resolves.toBeVisible();
    await expect(canvas.findByText("The Dark Knight")).resolves.toBeVisible();
    await expect(canvas.findByText("Interstellar")).resolves.toBeVisible();
    await waitFor(() => expect(canvas.queryAllByTestId("seen_date_chip")).toHaveLength(6));
    await waitFor(() => expect(canvas.queryAllByTestId("seen-today-button")).toHaveLength(3));
  },
};

export const TvSeriesSeasons: Story = {
  args: {
    ...Default.args,
    items: [{
      type: "series",
      movies: [1, 2, 3, 4, 5, 6].map((season) => ({
        id: `expanse-${season}`,
        title: "The Expanse",
        subtitle: `Season ${season}`,
        plot: "A disparate band of antiheroes unravel a vast conspiracy.",
        genres: ["Drama", "Sci-Fi"],
        mediaType: "Blu-ray",
        istv: true,
        ownerid: 123,
        diskid: `D00${season}`,
      })),
    }],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const stack = canvas.getByTestId("series-stack");
    await expect(within(stack).getByText("Season 1")).toBeVisible();
    const seasonsList = canvas.getByTestId("series-stack-seasons");
    await expect(seasonsList).toHaveAttribute("aria-hidden", "true");
    const toggle = within(stack).getByTestId("series-stack-toggle");
    await userEvent.click(toggle);
    await expect(seasonsList).toHaveAttribute("aria-hidden", "false");
    await waitFor(() => expect(seasonsList).toBeVisible());
    await expect(canvas.getAllByTestId("series-stack-toggle")).toHaveLength(6);
    await expect(canvas.getByText("2/6")).toBeVisible();
    const seasonToggles = canvas.getAllByTestId("series-stack-toggle");
    const lastSeasonToggle = seasonToggles[seasonToggles.length - 1];
    if (!lastSeasonToggle) throw new Error("Expected the last season toggle");
    await userEvent.click(lastSeasonToggle);
    await expect(seasonsList).toHaveAttribute("aria-hidden", "true");
    await expect(toggle).toHaveFocus();
  },
};
