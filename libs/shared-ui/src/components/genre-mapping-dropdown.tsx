"use client";

import { Button, Chip, Dropdown, Header, Separator } from "@heroui/react";
import { useTranslation } from "react-i18next";
import { PencilIcon } from "../icons";
import { GenreMappingListItem } from "./genre-mapping-list-item";

export interface GenreManagementProviderMapping {
  id: number;
  scope: string;
  providerKey: string;
  label: string;
}

type ProviderGenre = { id: number | string; name: string };
type Status = "loading" | "error" | "ready";

export interface GenreMappingSection<Genre extends ProviderGenre> {
  scope: string;
  heading: string;
  label: string;
  color?: "accent" | "default";
  status: Status;
  genres?: Genre[];
}

interface GenreMappingDropdownProps<Genre extends ProviderGenre> {
  testId: string;
  menuTestId: string;
  genreName: string;
  isPending?: boolean;
  mappings: GenreManagementProviderMapping[];
  mappingCounts: Record<string, number>;
  mappingsStatus: Status;
  catalogStatus?: Status;
  sections: GenreMappingSection<Genre>[];
  onOpen: () => void;
  onAssign: (genre: Genre) => void;
  onRemove: (id: number) => void;
}

export function GenreMappingDropdown<Genre extends ProviderGenre>({
  testId, menuTestId, genreName, isPending, mappings, mappingCounts, mappingsStatus,
  catalogStatus = "ready", sections, onOpen, onAssign, onRemove,
}: GenreMappingDropdownProps<Genre>) {
  const { t } = useTranslation();
  const action = mappings.length ? t("genre_management.edit_mapping") : t("genre_management.add_mapping");
  const sectionFor = (scope: string) => sections.find((section) => section.scope === scope);

  return (
    <div className="flex w-full min-w-0 flex-wrap items-center gap-1.5" data-testid={testId}>
      {mappings.map((mapping) => (
        <Chip key={mapping.id} className="max-w-full whitespace-normal" size="sm" variant="soft" color={sectionFor(mapping.scope)?.color ?? "default"}>
          <span className="me-1 opacity-75">{sectionFor(mapping.scope)?.label ?? mapping.scope} ·</span>
          {mapping.label}
        </Chip>
      ))}
      <Dropdown onOpenChange={(open) => { if (open) onOpen(); }}>
        <Button
          size="sm"
          variant="ghost"
          isIconOnly
          isDisabled={isPending}
          aria-label={t("genre_management.mapping_for", { action, genre: genreName })}
          {...({ title: action } as { title: string })}
        >
          <PencilIcon size={16} />
        </Button>
        <Dropdown.Popover placement="bottom start" className="min-w-56">
          <Dropdown.Menu className="max-h-80 overflow-y-auto" data-testid={menuTestId}>
            {mappingsStatus !== "ready" ? (
              <Dropdown.Item id="mappings-status" isDisabled>
                {t(`genre_management.mappings_${mappingsStatus}`)}
              </Dropdown.Item>
            ) : (
              <>
                {mappings.length > 0 && (
                  <>
                    <Dropdown.Section>
                      <Header>{t("genre_management.remove_mapping")}</Header>
                      {mappings.map((mapping) => (
                        <Dropdown.Item key={mapping.id} id={`remove:${mapping.id}`} variant="danger" onAction={() => onRemove(mapping.id)}>
                          {sectionFor(mapping.scope)?.label ?? mapping.scope} · {mapping.label}
                        </Dropdown.Item>
                      ))}
                    </Dropdown.Section>
                    <Separator />
                  </>
                )}
                {sections.length === 0 && (
                  <Dropdown.Item id="catalog-status" isDisabled>
                    {t(`genre_management.catalog_${catalogStatus === "ready" ? "empty" : catalogStatus}`)}
                  </Dropdown.Item>
                )}
                {sections.map(({ scope, heading, status, genres }) => (
                  <Dropdown.Section key={scope}>
                    <Header>{heading}</Header>
                    {genres?.length ? genres.map((item) => {
                      const identity = `${scope}:${item.id}`;
                      const alreadyMapped = mappings.some((mapping) => mapping.scope === scope && mapping.providerKey === String(item.id));
                      return (
                        <Dropdown.Item
                          key={item.id}
                          id={identity}
                          isDisabled={alreadyMapped}
                          onAction={() => onAssign(item)}
                        >
                          <GenreMappingListItem label={item.name} mappingCount={mappingCounts[identity] ?? 0} />
                        </Dropdown.Item>
                      );
                    }) : (
                      <Dropdown.Item id={`${scope}:status`} isDisabled>
                        {t(`genre_management.catalog_${status === "ready" ? "empty" : status}`)}
                      </Dropdown.Item>
                    )}
                  </Dropdown.Section>
                ))}
              </>
            )}
          </Dropdown.Menu>
        </Dropdown.Popover>
      </Dropdown>
    </div>
  );
}
