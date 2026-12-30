/**
 * @jest-environment jsdom
 */
import "@testing-library/jest-dom";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { GenreManagementPanel } from "./genre-management-panel";
import {
  addGenre,
  removeUnusedGenre,
  updateGenreName,
  assignTmdbGenreMapping,
  getTmdbGenreMappings,
  getTmdbGenres,
  unassignTmdbGenreMapping,
} from "../services/actions/genreManagement";

jest.mock("../services/actions/genreManagement", () => ({
  addGenre: jest.fn(),
  removeUnusedGenre: jest.fn(),
  updateGenreName: jest.fn(),
  assignTmdbGenreMapping: jest.fn(),
  getTmdbGenreMappings: jest.fn(),
  getTmdbGenres: jest.fn(),
  unassignTmdbGenreMapping: jest.fn(),
}));

jest.mock("@heroui/react", () => {
  const { Children, cloneElement, createElement, useState } = jest.requireActual("react") as typeof import("react");
  const Button = ({
    children,
    isDisabled,
    isPending,
    onPress,
    type = "button",
    "aria-label": ariaLabel,
  }: {
    children: React.ReactNode;
    isDisabled?: boolean;
    isPending?: boolean;
    onPress?: () => void;
    type?: "button" | "submit";
    "aria-label"?: string;
  }) =>
    createElement(
      "button",
      { "aria-label": ariaLabel, disabled: isDisabled || isPending, onClick: onPress, type },
      children,
    );
  const Table: Record<string, unknown> = Object.assign(
    ({ children }: { children: React.ReactNode }) => createElement("div", null, children),
    {
      ScrollContainer: ({ children }: { children: React.ReactNode }) =>
        createElement("div", null, children),
      Content: ({
        children,
        "aria-label": ariaLabel,
      }: {
        children: React.ReactNode;
        "aria-label": string;
      }) => createElement("table", { "aria-label": ariaLabel }, children),
      Header: ({ children }: { children: React.ReactNode }) =>
        createElement("thead", null, createElement("tr", null, children)),
      Column: ({ children }: { children: React.ReactNode }) => createElement("th", null, children),
      Body: ({ children }: { children: React.ReactNode }) => createElement("tbody", null, children),
      Row: ({ children, id }: { children: React.ReactNode; id: number }) =>
        createElement("tr", { id: String(id) }, children),
      Cell: ({ children }: { children: React.ReactNode }) => createElement("td", null, children),
    },
  );
  const Dropdown = Object.assign(
    ({ children, onOpenChange }: { children: React.ReactNode; onOpenChange: (open: boolean) => void }) => {
      const [open, setOpen] = useState(false);
      const [trigger, popover] = Children.toArray(children) as React.ReactElement<{ onPress?: () => void }>[];
      return [
        cloneElement(trigger, { key: "trigger", onPress: () => { setOpen(!open); onOpenChange(!open); } }),
        open && cloneElement(popover, { key: "popover" }),
      ];
    },
    {
      Popover: ({ children }: { children: React.ReactNode }) => createElement("div", null, children),
      Menu: ({ children }: { children: React.ReactNode }) => createElement("div", { role: "menu" }, children),
      Section: ({ children }: { children: React.ReactNode }) => createElement("div", { role: "group" }, children),
      Item: ({ children, onAction, isDisabled }: { children: React.ReactNode; onAction?: () => void; isDisabled?: boolean }) =>
        createElement("button", { role: "menuitem", onClick: onAction, disabled: isDisabled }, children),
    },
  );
  const Text = ({ children }: { children: React.ReactNode }) => createElement("span", null, children);
  return { Button, Table, Dropdown, Badge: Text, Chip: Text, Header: Text, Separator: () => null };
});

jest.mock("react-i18next", () => ({
  initReactI18next: { type: "3rdParty", init: jest.fn() },
  useTranslation: () => ({
    t: (key: string, options?: { action: string; genre: string }) =>
      ({
        "genre_management.title": "Genre management",
        "genre_management.description": "Manage collection genres.",
        "genre_management.name": "Genre",
        "genre_management.movie_count": "Movies",
        "genre_management.add_mapping": "Add mapping",
        "genre_management.edit_mapping": "Edit mappings",
        "genre_management.mapping_for": `${options?.action} for ${options?.genre}`,
        "genre_management.tmdb_scope_movie": "Movie",
        "genre_management.tmdb_scope_tv": "TV",
        "genre_management.actions": "Actions",
        "genre_management.add": "Add genre",
        "genre_management.rename": "Rename",
        "genre_management.save": "Save",
        "genre_management.empty": "No genres are available.",
        "genre_management.added_title": "Genre added",
        "genre_management.updated_title": "Genre updated",
        "genre_management.deleted_title": "Genre deleted",
        "genre_management.error_title": "Genre management failed",
        "common.discard": "Discard",
        "common.delete": "Delete",
      })[key] ?? key,
  }),
}));

jest.mock("../../lib/app-toast", () => ({ showAppToast: jest.fn() }));

const addGenreMock = jest.mocked(addGenre);
const updateGenreNameMock = jest.mocked(updateGenreName);
const removeUnusedGenreMock = jest.mocked(removeUnusedGenre);
const getMappingsMock = jest.mocked(getTmdbGenreMappings);
const getTmdbGenresMock = jest.mocked(getTmdbGenres);
const assignMappingMock = jest.mocked(assignTmdbGenreMapping);
const removeMappingMock = jest.mocked(unassignTmdbGenreMapping);

describe("GenreManagementPanel", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("shows movie counts, supports add and rename, and only enables deletion for unused genres", async () => {
    getMappingsMock.mockResolvedValue({ ok: true, data: [] });
    addGenreMock.mockResolvedValue({
      ok: true,
      data: { id: 3, name: "Mystery", movieCount: 0 },
    });
    updateGenreNameMock.mockResolvedValue({
      ok: true,
      data: { id: 3, name: "Noir", movieCount: 0 },
    });
    removeUnusedGenreMock.mockResolvedValue({ ok: true, data: 3 });

    render(
      <GenreManagementPanel
        genres={[
          { id: 1, name: "Drama", movieCount: 4 },
          { id: 2, name: "Western", movieCount: 0 },
        ]}
      />,
    );

    const dramaRow = screen.getByRole("row", { name: /Drama/ });
    expect(within(dramaRow).getByText("4")).toBeInTheDocument();
    expect(within(dramaRow).getByRole("button", { name: "Delete" })).toBeDisabled();
    const westernRow = screen.getByRole("row", { name: /Western/ });
    expect(within(westernRow).getByRole("button", { name: "Delete" })).toBeEnabled();

    fireEvent.change(screen.getByRole("textbox", { name: "Genre" }), {
      target: { value: "Mystery" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add genre" }));
    await waitFor(() =>
      expect(screen.getByRole("row", { name: /Mystery/ })).toBeInTheDocument(),
    );
    expect(addGenreMock).toHaveBeenCalledWith("Mystery");

    const mysteryRow = screen.getByRole("row", { name: /Mystery/ });
    fireEvent.click(within(mysteryRow).getByRole("button", { name: "Rename" }));
    fireEvent.change(within(mysteryRow).getByRole("textbox", { name: "Genre" }), {
      target: { value: "Noir" },
    });
    fireEvent.click(within(mysteryRow).getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(screen.getByRole("row", { name: /Noir/ })).toBeInTheDocument(),
    );
    expect(updateGenreNameMock).toHaveBeenCalledWith(3, "Noir");

    const noirRow = screen.getByRole("row", { name: /Noir/ });
    fireEvent.click(within(noirRow).getByRole("button", { name: "Delete" }));
    await waitFor(() =>
      expect(screen.queryByRole("row", { name: /Noir/ })).not.toBeInTheDocument(),
    );
    expect(removeUnusedGenreMock).toHaveBeenCalledWith(3);
  });

  it("shows mapping counts, allows mappings to multiple local genres, and updates counts when removed", async () => {
    getMappingsMock.mockResolvedValue({
      ok: true,
      data: [{ id: 10, provider: "tmdb", scope: "movie", providerKey: "18", label: "Drama", genreId: 1 }],
    });
    getTmdbGenresMock.mockImplementation(async (scope) => ({
      ok: true, data: scope === "movie"
        ? [{ id: 18, name: "Drama", scope }, { id: 28, name: "Action", scope }]
        : [{ id: 18, name: "TV Drama", scope }],
    }));
    assignMappingMock.mockResolvedValue({ ok: true, data: { id: 11, provider: "tmdb", scope: "movie", providerKey: "18", label: "Drama", genreId: 2 } });
    removeMappingMock.mockResolvedValue({ ok: true, data: 10 });
    render(<GenreManagementPanel genres={[{ id: 1, name: "Drama", movieCount: 0 }, { id: 2, name: "Action", movieCount: 0 }]} />);

    const dramaCell = within(screen.getByTestId("genre-management-tmdb-1"));
    const actionCell = within(screen.getByTestId("genre-management-tmdb-2"));
    const editDrama = await dramaCell.findByRole("button", { name: "Edit mappings for Drama" });
    expect(getTmdbGenresMock).not.toHaveBeenCalled();
    fireEvent.click(actionCell.getByRole("button", { name: "Add mapping for Action" }));
    const availableDrama = await actionCell.findByRole("menuitem", { name: "Drama 1" });
    expect(getTmdbGenresMock).toHaveBeenCalledWith("movie");
    expect(getTmdbGenresMock).toHaveBeenCalledWith("tv");
    expect(actionCell.getByRole("menuitem", { name: "TV Drama" })).toBeEnabled();
    expect(actionCell.getByRole("menuitem", { name: "Drama 1" })).toBeEnabled();
    fireEvent.click(availableDrama);
    await waitFor(() => expect(assignMappingMock).toHaveBeenCalledWith("movie", "18", "Drama", 2));

    await waitFor(() => expect(editDrama).toBeEnabled());
    fireEvent.click(editDrama);
    expect(dramaCell.getByRole("menuitem", { name: "Drama 2" })).toBeDisabled();
    fireEvent.click(dramaCell.getByRole("menuitem", { name: "Movie · Drama" }));
    await waitFor(() => expect(removeMappingMock).toHaveBeenCalledWith(10));
    expect(await dramaCell.findByRole("menuitem", { name: "Drama 1" })).toBeEnabled();
    expect(getTmdbGenresMock).toHaveBeenCalledTimes(2);
  });
});
