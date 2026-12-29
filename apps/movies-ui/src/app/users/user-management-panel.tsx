"use client";

import { Button } from "@heroui/react";
import { useState } from "react";
import {
  changeUserPermission,
  createAllowedUser,
  type ManagedUser,
} from "../services/actions/userManagement";
import { UserManagementTable } from "@nx-movies-db/shared-ui";
import { useTranslation } from "react-i18next";
import { showAppToast } from "../../lib/app-toast";

export function UserManagementPanel({
  users,
  currentUserId,
}: {
  users: ManagedUser[];
  currentUserId: number;
}) {
  const { t } = useTranslation();
  const [managedUsers, setManagedUsers] = useState(users);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [updatingUserId, setUpdatingUserId] = useState<number | null>(null);

  async function addUser(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsAdding(true);
    try {
      const result = await createAllowedUser(name, email);
      if (!result.ok) {
        showAppToast({
          title: t("user_management.toast_error_title"),
          description: result.error,
          severity: "danger",
        });
        return;
      }
      setManagedUsers((current) => [...current, result.data]);
      setName("");
      setEmail("");
      showAppToast({
        title: t("user_management.user_added_title"),
        description: t("user_management.allowed_user", { name: result.data.name }),
        severity: "success",
      });
    } catch (error) {
      showAppToast({
        title: t("user_management.toast_error_title"),
        description: error instanceof Error ? error.message : String(error),
        severity: "danger",
      });
    } finally {
      setIsAdding(false);
    }
  }

  async function updatePermission(userId: number, permissions: 0 | 15 | 20) {
    setUpdatingUserId(userId);
    try {
      const result = await changeUserPermission(userId, permissions);
      if (!result.ok) {
        showAppToast({
          title: t("user_management.toast_error_title"),
          description: result.error,
          severity: "danger",
        });
        return;
      }
      setManagedUsers((current) =>
        current.map((user) => (user.id === result.data.id ? result.data : user)),
      );
      showAppToast({
        title: t("user_management.user_updated_title"),
        description: t("user_management.updated_access", { name: result.data.name }),
        severity: "success",
      });
    } catch (error) {
      showAppToast({
        title: t("user_management.toast_error_title"),
        description: error instanceof Error ? error.message : String(error),
        severity: "danger",
      });
    } finally {
      setUpdatingUserId(null);
    }
  }

  return (
    <section className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6">
      <header>
        <h1 className="text-2xl font-semibold">{t("user_management.title")}</h1>
        <p className="mt-1 text-sm text-muted">
          {t("user_management.description")}
        </p>
      </header>

      <form
        className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:items-end"
        onSubmit={addUser}
      >
        <label className="flex flex-1 flex-col gap-1 text-sm">
          {t("user_management.name")}
          <input
            className="min-h-10 rounded-lg border border-border bg-background px-3"
            maxLength={255}
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <label className="flex flex-1 flex-col gap-1 text-sm">
          {t("user_management.email")}
          <input
            className="min-h-10 rounded-lg border border-border bg-background px-3"
            autoComplete="email"
            required
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <Button isPending={isAdding} type="submit">
          {t("user_management.add_user")}
        </Button>
      </form>

      <UserManagementTable
        users={managedUsers}
        currentUserId={currentUserId}
        updatingUserId={updatingUserId}
        onPermissionChange={updatePermission}
      />
    </section>
  );
}
