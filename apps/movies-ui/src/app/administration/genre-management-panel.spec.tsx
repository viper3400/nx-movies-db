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
} from "../services/actions/genreManagement";

jest.mock("../services/actions/genreManagement", () => ({
  addGenre: jest.fn(),
  removeUnusedGenre: jest.fn(),
  updateGenreName: jest.fn(),
}));

jest.mock("@heroui/react", () => {
  const { createElement } = jest.requireActual("react") as typeof import("react");
  const Button = ({
    children,
    isDisabled,
    isPending,
    onPress,
    type = "button",
  }: {
    children: React.ReactNode;
    isDisabled?: boolean;
    isPending?: boolean;
    onPress?: () => void;
    type?: "button" | "submit";
  }) =>
    createElement(
      "button",
      { disabled: isDisabled || isPending, onClick: onPress, type },
      children,
    );
  const Table: Record<string, unknown> = Object.assign(
    ({ children }: { children: React.ReactNode }) => createElement("table", null, children),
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
  return { Button, Table };
});

jest.mock("react-i18next", () => ({
  initReactI18next: { type: "3rdParty", init: jest.fn() },
  useTranslation: () => ({
    t: (key: string) =>
      ({
        "genre_management.title": "Genre management",
        "genre_management.description": "Manage collection genres.",
        "genre_management.name": "Genre",
        "genre_management.movie_count": "Movies",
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

describe("GenreManagementPanel", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("shows movie counts, supports add and rename, and only enables deletion for unused genres", async () => {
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
});
