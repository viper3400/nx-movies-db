import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { UserManagementTable, type ManagedUserRow } from "./user-management-table";

const users: ManagedUserRow[] = [
  { id: 21, name: "Alex Admin", email: "alex@example.com", permissions: 15 },
  { id: 22, name: "Morgan Member", email: "morgan@example.com", permissions: 20 },
  { id: 23, name: "Taylor Revoked", email: "taylor@example.com", permissions: 0 },
  { id: 24, name: "Casey Legacy", email: "casey@example.com", permissions: 10 },
];

const meta: Meta<typeof UserManagementTable> = {
  title: "User Management/UserManagementTable",
  component: UserManagementTable,
  args: {
    users,
    currentUserId: 21,
    onPermissionChange: (userId, permissions) =>
      console.info("Change user permission", { userId, permissions }),
  },
};

export default meta;
type Story = StoryObj<typeof UserManagementTable>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const table = within(canvas.getByTestId("user-management-table"));
    const currentAdminRow = within(canvas.getByTestId("user-management-row-21").closest("tr")!);

    await expect(table.getByRole("table", { name: "User access management" })).toBeInTheDocument();
    await expect(currentAdminRow.getByText("Admin (you)")).toBeInTheDocument();
    await expect(currentAdminRow.getByRole("button", { name: "Make user" })).toBeDisabled();
    await expect(currentAdminRow.getByRole("button", { name: "Revoke" })).toBeDisabled();
  },
};
