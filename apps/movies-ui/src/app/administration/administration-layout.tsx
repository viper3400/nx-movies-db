"use client";

import { AdministrationSidebar } from "@nx-movies-db/shared-ui";
import { useTranslation } from "react-i18next";
import type { ManagedUser } from "../services/actions/userManagement";
import { UserManagementPanel } from "./user-management-panel";

export function AdministrationLayout({
  users,
  currentUserId,
}: {
  users: ManagedUser[];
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
        ]}
      />
    </main>
  );
}
