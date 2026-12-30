import { Chip } from "@heroui/react";

export interface GenreMappingListItemProps {
  label: string;
  mappingCount: number;
}

export function GenreMappingListItem({ label, mappingCount }: GenreMappingListItemProps) {
  return (
    <span
      className="inline-flex items-center gap-2"
      data-testid="genre-mapping-list-item"
    >
      <span>{label}</span>
      {mappingCount > 0 && (
        <Chip
          className="text-center"
          data-testid="genre-mapping-count"
          size="md"
          variant="soft"
          color="accent"
        >
          {mappingCount}
        </Chip>
      )}
    </span>
  );
}
