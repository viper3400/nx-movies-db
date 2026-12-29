import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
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
    const row = within(canvas.getByTestId("genre-management-row-2").closest("tr")!);
    await expect(row.getByRole("textbox", { name: "Genre" })).toHaveValue("Western");
    await expect(row.getByRole("button", { name: "Save" })).toBeEnabled();
    await expect(row.getByRole("button", { name: "Discard" })).toBeEnabled();
  },
};
