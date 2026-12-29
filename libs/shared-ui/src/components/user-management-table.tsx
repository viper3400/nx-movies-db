"use client";

import { Button, Table } from "@heroui/react";

export interface ManagedUserRow {
  id: number;
  name: string;
  email: string | null;
  permissions: number | null;
}

export interface UserManagementTableProps {
  users: ManagedUserRow[];
  currentUserId: number;
  isUpdating?: boolean;
  onPermissionChange: (userId: number, permissions: 0 | 15 | 20) => void;
}

function permissionLabel(permissions: number | null) {
  if (permissions === 15) return "Admin";
  if (permissions === 20) return "User";
  if (permissions === 0) return "Revoked";
  return "No access";
}

export function UserManagementTable({
  users,
  currentUserId,
  isUpdating = false,
  onPermissionChange,
}: UserManagementTableProps) {
  return (
    <div className="w-full overflow-x-auto" data-testid="user-management-table">
      <Table>
        <Table.ScrollContainer>
          <Table.Content aria-label="User access management" className="min-w-[680px]">
            <Table.Header>
              <Table.Column isRowHeader>Name</Table.Column>
              <Table.Column>Email</Table.Column>
              <Table.Column>Access</Table.Column>
              <Table.Column>Manage access</Table.Column>
            </Table.Header>
            <Table.Body>
              {users.map((user) => {
                const isCurrentUser = user.id === currentUserId;
                return (
                  <Table.Row key={user.id} id={user.id}>
                    <Table.Cell>
                      <span data-testid={`user-management-row-${user.id}`}>{user.name}</span>
                    </Table.Cell>
                    <Table.Cell>{user.email ?? "—"}</Table.Cell>
                    <Table.Cell>
                      {permissionLabel(user.permissions)}
                      {isCurrentUser ? " (you)" : ""}
                    </Table.Cell>
                    <Table.Cell>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          isDisabled={isUpdating || user.permissions === 15}
                          onPress={() => onPermissionChange(user.id, 15)}
                        >
                          Make admin
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          isDisabled={isUpdating || user.permissions === 20 || isCurrentUser}
                          onPress={() => onPermissionChange(user.id, 20)}
                        >
                          Make user
                        </Button>
                        <Button
                          size="sm"
                          variant="danger-soft"
                          isDisabled={isUpdating || user.permissions === 0 || isCurrentUser}
                          onPress={() => onPermissionChange(user.id, 0)}
                        >
                          Revoke
                        </Button>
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
        <p className="py-6 text-center text-sm text-muted">No users have been added yet.</p>
      )}
    </div>
  );
}
