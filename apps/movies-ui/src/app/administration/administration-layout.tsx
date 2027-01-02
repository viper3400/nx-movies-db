"use client";

import { AdministrationSidebar } from "@nx-movies-db/shared-ui";
import { useTranslation } from "react-i18next";
import type { ManagedUser } from "../services/actions/userManagement";
import type { ManagedGenre } from "../services/actions/genreManagement";
import { UserManagementPanel } from "./user-management-panel";
import { GenreManagementPanel } from "./genre-management-panel";
import { GlobalSettingsPanel } from "./global-settings-panel";

export function AdministrationLayout({
  users,
  genres,
  currentUserId,
}: {
  users: ManagedUser[];
  genres: ManagedGenre[];
  currentUserId: number;
}) {
  const { t } = useTranslation();

  return (
    <main className="w-full px-4 py-6 lg:px-8">
      <AdministrationSidebar
        ariaLabel={t("administration.sidebar_label")}
        defaultSelectedId="users"
        items={[
          {
            id: "users",
            label: t("administration.users"),
            content: <UserManagementPanel users={users} currentUserId={currentUserId} />,
          },
          {
            id: "genres",
            label: t("administration.genres"),
            content: <GenreManagementPanel genres={genres} />,
          },
          {
            id: "global-settings",
            label: t("administration.global_settings"),
            content: <GlobalSettingsPanel />,
          },
        ]}
      />
    </main>
  );
}
