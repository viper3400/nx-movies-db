import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { AdministrationSidebar } from "./administration-sidebar";

const items = [
  {
    id: "users",
    label: "Users",
    content: (
      <div className="rounded-xl border border-border bg-surface p-6">
        <h2 className="text-xl font-semibold">User management</h2>
        <p className="mt-2 text-sm text-muted">
          Manage users and their access to the application.
        </p>
      </div>
    ),
  },
  {
    id: "audit",
    label: "Audit log",
    content: (
      <div className="rounded-xl border border-border bg-surface p-6">
        <h2 className="text-xl font-semibold">Audit log</h2>
        <p className="mt-2 text-sm text-muted">
          This section can host another administration feature.
        </p>
      </div>
    ),
  },
];

const meta: Meta<typeof AdministrationSidebar> = {
  title: "Navigation/AdministrationSidebar",
  component: AdministrationSidebar,
  render: () => (
    <AdministrationSidebar
      ariaLabel="Administration sections"
      defaultSelectedId="users"
      items={items}
    />
  ),
};

export default meta;
type Story = StoryObj<typeof AdministrationSidebar>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const navigation = canvas.getByRole("navigation", { name: "Administration sections" });

    await expect(within(navigation).getByRole("button", { name: "Users" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(canvas.getByRole("heading", { name: "User management" })).toBeVisible();

    await userEvent.click(within(navigation).getByRole("button", { name: "Audit log" }));
    await expect(canvas.getByRole("heading", { name: "Audit log" })).toBeVisible();
    await expect(within(navigation).getByRole("button", { name: "Audit log" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  },
};
