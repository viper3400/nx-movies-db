/**
 * @jest-environment jsdom
 */
import "@testing-library/jest-dom";
import React from "react";
import { render, screen } from "@testing-library/react";
import NavbarComponent from "./navbar";
import { useSession } from "next-auth/react";
import { NavbarComponent as SharedNavbarComponent } from "@nx-movies-db/shared-ui";
import { isCurrentUserAdmin } from "../app/services/actions/userManagement";

jest.mock("../app/services/actions/userManagement", () => ({
  isCurrentUserAdmin: jest.fn(),
}));

jest.mock("@nx-movies-db/shared-ui", () => ({
  NavbarComponent: jest.fn(({ menuLinks }) => (
    <nav>
      {menuLinks.map((menuLink: { href: string; label: string }) => (
        <a href={menuLink.href} key={menuLink.href}>
          {menuLink.label}
        </a>
      ))}
    </nav>
  )),
}));

jest.mock("next-auth/react", () => ({
  signOut: jest.fn(),
  useSession: jest.fn(),
}));

const mockUseSession = jest.mocked(useSession);
const mockSharedNavbarComponent = jest.mocked(SharedNavbarComponent);
const mockIsCurrentUserAdmin = jest.mocked(isCurrentUserAdmin);

describe("NavbarComponent", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockIsCurrentUserAdmin.mockResolvedValue(false);
  });

  it("links the add/import menu item to the unified new-entry route", () => {
    mockUseSession.mockReturnValue({
      data: {
        expires: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
        user: {
          name: "User",
          email: "user@example.com",
        },
      },
      status: "authenticated",
      update: jest.fn(),
    });

    render(<NavbarComponent />);

    expect(screen.getByRole("link", { name: "Film hinzufügen" })).toHaveAttribute("href", "/edit/new");
    expect(screen.queryByRole("link", { name: "TMDB Import" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Administration" })).not.toBeInTheDocument();
    expect(mockSharedNavbarComponent).toHaveBeenCalledWith(
      expect.objectContaining({
        menuLinks: expect.arrayContaining([
          { href: "/edit/new", label: "Film hinzufügen" },
          { href: "/info", label: "Info" },
        ]),
        userEmail: "user@example.com",
        userName: "User",
      }),
      undefined,
    );
  });

  it("shows the administration menu item only to admins", async () => {
    mockIsCurrentUserAdmin.mockResolvedValue(true);
    mockUseSession.mockReturnValue({
      data: {
        expires: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
        user: {
          name: "Admin",
          email: "admin@example.com",
        },
      },
      status: "authenticated",
      update: jest.fn(),
    });

    render(<NavbarComponent />);

    expect(await screen.findByRole("link", { name: "Administration" })).toHaveAttribute(
      "href",
      "/administration",
    );
  });
});
