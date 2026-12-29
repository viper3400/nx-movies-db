"use client";

import { Button, Table } from "@heroui/react";
import { useTranslation } from "react-i18next";

export interface ManagedUserRow {
  id: number;
  name: string;
  email: string | null;
  permissions: number | null;
  ownerCount: number;
  favouriteCount: number;
  watchAgainCount: number;
  seenCount: number;
}

export interface UserManagementTableProps {
  users: ManagedUserRow[];
  currentUserId: number;
  updatingUserId?: number | null;
  onPermissionChange: (userId: number, permissions: 0 | 15 | 20) => void;
}

export function UserManagementTable({
  users,
  currentUserId,
  updatingUserId = null,
  onPermissionChange,
}: UserManagementTableProps) {
  const { t } = useTranslation();
  const permissionLabel = (permissions: number | null) => {
    if (permissions === 15) return t("user_management.admin");
    if (permissions === 20) return t("user_management.user");
    if (permissions === 0) return t("user_management.revoked");
    return t("user_management.no_access");
  };

  return (
    <div className="w-full overflow-x-auto" data-testid="user-management-table">
      <Table className="w-full">
        <Table.ScrollContainer>
          <Table.Content
            aria-label={t("user_management.title")}
            className="w-full min-w-[1050px]"
          >
            <Table.Header>
              <Table.Column isRowHeader>{t("user_management.name")}</Table.Column>
              <Table.Column>{t("user_management.email")}</Table.Column>
              <Table.Column>{t("user_management.access")}</Table.Column>
              <Table.Column className="text-center" minWidth={74}>{t("user_management.owner")}</Table.Column>
              <Table.Column className="text-center" minWidth={88}>{t("user_management.favourites")}</Table.Column>
              <Table.Column className="text-center" minWidth={94}>{t("user_management.watch_again")}</Table.Column>
              <Table.Column className="text-center" minWidth={66}>{t("user_management.seen")}</Table.Column>
              <Table.Column>{t("user_management.manage_access")}</Table.Column>
            </Table.Header>
            <Table.Body>
              {users.map((user) => {
                const isCurrentUser = user.id === currentUserId;
                const isUpdating = user.id === updatingUserId;
                const isRevoked = user.permissions === 0;
                const isAdmin = user.permissions === 15;
                return (
                  <Table.Row key={user.id} id={user.id}>
                    <Table.Cell>
                      <span data-testid={`user-management-row-${user.id}`}>{user.name}</span>
                    </Table.Cell>
                    <Table.Cell>{user.email ?? "—"}</Table.Cell>
                    <Table.Cell>
                      {permissionLabel(user.permissions)}
                      {isCurrentUser ? ` ${t("user_management.you")}` : ""}
                    </Table.Cell>
                    <Table.Cell className="text-center tabular-nums">{user.ownerCount}</Table.Cell>
                    <Table.Cell className="text-center tabular-nums">
                      {user.favouriteCount}
                    </Table.Cell>
                    <Table.Cell className="text-center tabular-nums">
                      {user.watchAgainCount}
                    </Table.Cell>
                    <Table.Cell className="text-center tabular-nums">{user.seenCount}</Table.Cell>
                    <Table.Cell>
                      <div className="flex flex-wrap gap-2">
                        {!isCurrentUser && isRevoked ? (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              isDisabled={isUpdating}
                              onPress={() => onPermissionChange(user.id, 20)}
                            >
                              {t("user_management.make_user")}
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              isDisabled={isUpdating}
                              onPress={() => onPermissionChange(user.id, 15)}
                            >
                              {t("user_management.make_admin")}
                            </Button>
                          </>
                        ) : !isCurrentUser ? (
                          <>
                            <Button
                              size="sm"
                              variant={isAdmin ? "outline" : "secondary"}
                              isDisabled={isUpdating}
                              onPress={() => onPermissionChange(user.id, isAdmin ? 20 : 15)}
                            >
                              {t(
                                isAdmin
                                  ? "user_management.make_user"
                                  : "user_management.make_admin",
                              )}
                            </Button>
                            <Button
                              size="sm"
                              variant="danger-soft"
                              isDisabled={isUpdating}
                              onPress={() => onPermissionChange(user.id, 0)}
                            >
                              {t("user_management.revoke")}
                            </Button>
                          </>
                        ) : null}
                      </div>
                    </Table.Cell>
                  </Table.Row>
                );
              })}
            </Table.Body>
          </Table.Content>
        </Table.ScrollContainer>
      </Table>
      {users.length === 0 && (
        <p className="py-6 text-center text-sm text-muted">{t("user_management.empty")}</p>
      )}
    </div>
  );
}
