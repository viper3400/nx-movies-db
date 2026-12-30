import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, within } from "storybook/test";
import i18n from "../i18n/i18n";
import { GenreManagementTable } from "./genre-management-table";

const genres = [
  { id: 1, name: "Drama", movieCount: 6 },
  { id: 2, name: "Western", movieCount: 0 },
];

const meta: Meta<typeof GenreManagementTable> = {
  title: "Genre Management/GenreManagementTable",
  component: GenreManagementTable,
  args: {
    genres,
    editingGenreId: null,
    editingName: "",
    onBeginRename: (genre) => console.info("Rename genre", genre),
    onRenameNameChange: (name) => console.info("Update genre name", name),
    onRename: (genreId) => console.info("Save genre", genreId),
    onCancelRename: () => console.info("Cancel genre rename"),
    onDelete: (genre) => console.info("Delete genre", genre),
  },
};

export default meta;
type Story = StoryObj<typeof GenreManagementTable>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    await i18n.changeLanguage("de");
    const canvas = within(canvasElement);
    const table = within(canvas.getByTestId("genre-management-table"));
    const dramaRow = within(canvas.getByTestId("genre-management-row-1").closest("tr")!);
    const westernRow = within(canvas.getByTestId("genre-management-row-2").closest("tr")!);

    await expect(table.getByRole("grid", { name: "Genreverwaltung" })).toBeInTheDocument();
    await expect(dramaRow.getByText("6")).toBeInTheDocument();
    await expect(dramaRow.getByRole("button", { name: "Löschen" })).toBeDisabled();
    await expect(westernRow.getByText("0")).toBeInTheDocument();
    await expect(westernRow.getByRole("button", { name: "Umbenennen" })).toBeEnabled();
    await expect(westernRow.getByRole("button", { name: "Löschen" })).toBeEnabled();
    await i18n.changeLanguage("en");
  },
};

export const Renaming: Story = {
  args: {
    editingGenreId: 2,
    editingName: "Western",
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const row = within(canvas.getByTestId("genre-management-edit-form-2"));
    await expect(row.getByRole("textbox", { name: "Genre" })).toHaveValue("Western");
    await expect(row.getByRole("button", { name: "Save" })).toBeEnabled();
    await expect(row.getByRole("button", { name: "Discard" })).toBeEnabled();
  },
};

export const WithTmdbMappings: Story = {
  args: {
    providerMappings: [
      { id: 1, scope: "movie", providerKey: "18", label: "Drama", genreId: 1 },
      { id: 2, scope: "tv", providerKey: "18", label: "Drama", genreId: 1 },
      { id: 3, scope: "movie", providerKey: "37", label: "Western", genreId: 1 },
    ],
    tmdb: {
      mappingsStatus: "ready",
      catalogs: {
        movie: { status: "ready", genres: [{ id: 37, name: "Western", scope: "movie" }] },
        tv: { status: "ready", genres: [{ id: 80, name: "Crime", scope: "tv" }] },
      },
      onOpen: fn(),
      onAssign: fn(),
      onRemove: fn(),
    },
  },
  play: async ({ canvasElement, userEvent, args }) => {
    await i18n.changeLanguage("en");
    const canvas = within(canvasElement);
    const drama = within(canvas.getByTestId("genre-management-tmdb-1"));
    const western = within(canvas.getByTestId("genre-management-tmdb-2"));
    const page = within(canvasElement.ownerDocument.body);

    await userEvent.click(drama.getByRole("button", { name: "Edit mappings for Drama" }));
    const editMenu = within(await page.findByTestId("genre-management-tmdb-menu-1"));
    await userEvent.click(editMenu.getByRole("menuitem", { name: "TV · Drama" }));
    await expect(args.tmdb?.onRemove).toHaveBeenCalledWith(2);

    await userEvent.click(western.getByRole("button", { name: "Add mapping for Western" }));
    const addMenu = within(await page.findByTestId("genre-management-tmdb-menu-2"));
    await expect(addMenu.getByRole("menuitem", { name: "Western 1" })).toBeEnabled();
    await userEvent.click(addMenu.getByRole("menuitem", { name: "Western 1" }));
    await expect(args.tmdb?.onAssign).toHaveBeenCalledWith(2, { id: 37, name: "Western", scope: "movie" });
  },
};
