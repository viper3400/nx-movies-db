import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { SeriesStack } from "./series-stack";

const meta: Meta<typeof SeriesStack> = {
  component: SeriesStack,
  title: "Collection/SeriesStack",
};
export default meta;

type Story = StoryObj<typeof SeriesStack>;

export const Default: Story = {
  args: {
    movies: [1, 2, 3].map((season) => ({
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
    imageBaseUrl: "",
    getImageUrl: () => "https://placehold.co/120x180",
    getDetailsUrl: (movie) => `/movies/details/${movie.id}`,
    loadSeenDatesForMovie: async () => [],
    loadUserFlagsForMovie: async (movieId) => ({ movieId, isFavorite: false, isWatchAgain: false }),
    updateFlagsForMovie: async () => undefined,
    setUserSeenDateForMovie: async () => undefined,
    deleteUserSeenDateForMovie: async () => undefined,
    movieCardLangResources: {
      seenTodayLabel: "Seen Today",
      chooseDateLabel: "Choose Date",
      deletedEntryLabel: "Deleted Entry",
      editLabel: "Edit",
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const stack = canvas.getByTestId("series-stack");
    await expect(within(stack).getByText("Season 1")).toBeVisible();
    await expect(within(stack).queryByText("Season 2")).not.toBeInTheDocument();
    await userEvent.click(within(stack).getByTestId("series-stack-toggle"));
    const seasons = canvas.getByTestId("series-stack-seasons");
    await waitFor(() => expect(seasons).toBeVisible());
    await expect(within(seasons).getByText("Season 2")).toBeVisible();
    await userEvent.click(within(stack).getByTestId("series-stack-toggle"));
    await expect(seasons).toHaveAttribute("aria-hidden", "true");
  },
};
