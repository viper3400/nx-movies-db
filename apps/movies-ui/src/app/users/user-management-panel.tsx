"use client";

import { Button } from "@heroui/react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  changeUserPermission,
  createAllowedUser,
  type ManagedUser,
} from "../services/actions/userManagement";
import { UserManagementTable } from "@nx-movies-db/shared-ui";

export function UserManagementPanel({
  users,
  currentUserId,
}: {
  users: ManagedUser[];
  currentUserId: number;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [isPending, startTransition] = useTransition();

  function addUser(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    startTransition(async () => {
      const result = await createAllowedUser(name, email);
      if (!result.ok) {
        setMessage(result.error);
        return;
      }
      setName("");
      setEmail("");
      setMessage(`Allowed ${result.data.name} to sign in.`);
      router.refresh();
    });
  }

  function updatePermission(userId: number, permissions: 0 | 15 | 20) {
    setMessage("");
    startTransition(async () => {
      const result = await changeUserPermission(userId, permissions);
      if (!result.ok) {
        setMessage(result.error);
        return;
      }
      setMessage(`Updated access for ${result.data.name}.`);
      router.refresh();
    });
  }

  return (
    <section className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6">
      <header>
        <h1 className="text-2xl font-semibold">User management</h1>
        <p className="mt-1 text-sm text-muted">
          Only users with Admin or User access can sign in. Revoked users keep their legacy record.
        </p>
      </header>

      <form
        className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:items-end"
        onSubmit={addUser}
      >
        <label className="flex flex-1 flex-col gap-1 text-sm">
          Name
          <input
            className="min-h-10 rounded-lg border border-border bg-background px-3"
            maxLength={255}
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <label className="flex flex-1 flex-col gap-1 text-sm">
          Email
          <input
            className="min-h-10 rounded-lg border border-border bg-background px-3"
            autoComplete="email"
            required
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <Button isPending={isPending} type="submit">
          Add user
        </Button>
      </form>

      {message && <p role="status" className="text-sm">{message}</p>}
      <UserManagementTable
        users={users}
        currentUserId={currentUserId}
        isUpdating={isPending}
        onPermissionChange={updatePermission}
      />
    </section>
  );
}
