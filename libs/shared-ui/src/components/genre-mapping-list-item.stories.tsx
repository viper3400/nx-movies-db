import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { GenreMappingListItem } from "./genre-mapping-list-item";

const meta: Meta<typeof GenreMappingListItem> = {
  title: "Genre Management/GenreMappingListItem",
  component: GenreMappingListItem,
  args: {
    label: "Drama",
    mappingCount: 3,
  },
};

export default meta;
type Story = StoryObj<typeof GenreMappingListItem>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const item = canvas.getByTestId("genre-mapping-list-item");
    await expect(item).toHaveTextContent("Drama");
    await expect(within(item).getByTestId("genre-mapping-count")).toHaveTextContent("3");
  },
};

export const Unmapped: Story = {
  args: { mappingCount: 0 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId("genre-mapping-list-item")).toHaveTextContent("Drama");
    await expect(canvas.queryByTestId("genre-mapping-count")).not.toBeInTheDocument();
  },
};
