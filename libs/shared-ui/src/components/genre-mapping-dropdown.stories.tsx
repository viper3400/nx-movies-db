import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, within } from "storybook/test";
import { GenreMappingDropdown } from "./genre-mapping-dropdown";

const meta = {
  title: "Genre Management/GenreMappingDropdown",
  component: GenreMappingDropdown,
  args: {
    testId: "genre-mapping-dropdown",
    menuTestId: "genre-mapping-menu",
    genreName: "Drama",
    mappingsStatus: "ready",
    onOpen: fn(),
    onAssign: fn(),
    onRemove: fn(),
  },
} satisfies Meta<typeof GenreMappingDropdown>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Tmdb: Story = {
  args: {
    mappings: [{ id: 1, scope: "movie", providerKey: "18", label: "Drama" }],
    mappingCounts: { "movie:18": 1, "tv:80": 2 },
    sections: [
      { scope: "movie", heading: "Add movie genre", label: "Movie", status: "ready", genres: [{ id: 18, name: "Drama" }] },
      { scope: "tv", heading: "Add TV genre", label: "TV", color: "accent", status: "ready", genres: [{ id: 80, name: "Crime" }] },
    ],
  },
  play: async ({ canvasElement, userEvent, args }) => {
    const field = within(within(canvasElement).getByTestId("genre-mapping-dropdown"));
    const page = within(canvasElement.ownerDocument.body);
    const pencil = field.getByRole("button", { name: "Edit mappings for Drama" });

    await userEvent.click(pencil);
    let menu = within(await page.findByTestId("genre-mapping-menu"));
    await expect(menu.getByRole("menuitem", { name: "Drama 1" })).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(menu.getByRole("menuitem", { name: "Crime 2" }));
    await expect(args.onAssign).toHaveBeenCalledWith({ id: 80, name: "Crime" });

    await userEvent.click(pencil);
    menu = within(await page.findByTestId("genre-mapping-menu"));
    await userEvent.click(menu.getByRole("menuitem", { name: "Movie · Drama" }));
    await expect(args.onRemove).toHaveBeenCalledWith(1);
  },
};

export const Plex: Story = {
  args: {
    mappings: [{ id: 2, scope: "1", providerKey: "18", label: "Drama" }],
    mappingCounts: { "1:18": 1, "2:18": 2 },
    sections: [
      { scope: "1", heading: "Movies", label: "Movies", status: "ready", genres: [{ id: "18", name: "Drama" }] },
      { scope: "2", heading: "TV Shows", label: "TV Shows", color: "accent", status: "ready", genres: [{ id: "18", name: "Drama" }] },
    ],
  },
  play: async ({ canvasElement, userEvent, args }) => {
    const field = within(within(canvasElement).getByTestId("genre-mapping-dropdown"));
    const page = within(canvasElement.ownerDocument.body);
    await userEvent.click(field.getByRole("button", { name: "Edit mappings for Drama" }));
    const menu = within(await page.findByTestId("genre-mapping-menu"));
    await expect(menu.getByRole("menuitem", { name: "Drama 1" })).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(menu.getByRole("menuitem", { name: "Drama 2" }));
    await expect(args.onAssign).toHaveBeenCalledWith({ id: "18", name: "Drama" });
  },
};
