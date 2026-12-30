"use client";

import { Button, Chip, Dropdown, Header, Separator, Table } from "@heroui/react";
import { PencilIcon } from "../icons";
import { useTranslation } from "react-i18next";

export interface GenreManagementRow {
  id: number;
  name: string;
  movieCount: number;
}

export interface GenreManagementProviderMapping {
  id: number;
  scope: string;
  providerKey: string;
  label: string;
}

export const tmdbGenreScopes = ["movie", "tv"] as const;
type TmdbScope = (typeof tmdbGenreScopes)[number];

export interface GenreManagementProviderGenre {
  id: number;
  name: string;
  scope: TmdbScope;
}

export type GenreManagementCatalog =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; genres: GenreManagementProviderGenre[] };

export interface GenreManagementTableProps {
  genres: GenreManagementRow[];
  editingGenreId: number | null;
  editingName: string;
  isPending?: boolean;
  onBeginRename: (genre: GenreManagementRow) => void;
  onRenameNameChange: (name: string) => void;
  onRename: (genreId: number) => void;
  onCancelRename: () => void;
  onDelete: (genre: GenreManagementRow) => void;
  providerMappings?: Array<GenreManagementProviderMapping & { genreId: number }>;
  tmdb?: {
    catalogs: Partial<Record<TmdbScope, GenreManagementCatalog>>;
    mappingsStatus: "loading" | "error" | "ready";
    onOpen: () => void;
    onAssign: (genreId: number, providerGenre: GenreManagementProviderGenre) => void;
    onRemove: (mappingId: number) => void;
  };
}

function TmdbMappingCell({ genre, mappings, tmdb, isPending, mappingCounts }: {
  genre: GenreManagementRow;
  mappings: GenreManagementProviderMapping[];
  tmdb: NonNullable<GenreManagementTableProps["tmdb"]>;
  isPending: boolean;
  mappingCounts: Record<string, number>;
}) {
  const { t } = useTranslation();
  const action = mappings.length ? t("genre_management.edit_mapping") : t("genre_management.add_mapping");

  return (
    <div className="flex min-w-44 flex-wrap items-center gap-1.5" data-testid={`genre-management-tmdb-${genre.id}`}>
      {mappings.map((mapping) => (
        <Chip key={mapping.id} size="sm" variant="soft" color={mapping.scope === "tv" ? "accent" : "default"}>
          <span className="me-1 opacity-75">{t(`genre_management.tmdb_scope_${mapping.scope}`)} ·</span>
          {mapping.label}
        </Chip>
      ))}
      <Dropdown onOpenChange={(open) => { if (open) tmdb.onOpen(); }}>
        <Button
          size="sm"
          variant="ghost"
          isIconOnly
          isDisabled={isPending}
          aria-label={t("genre_management.mapping_for", { action, genre: genre.name })}
          {...({ title: action } as { title: string })}
        >
          <PencilIcon size={16} />
        </Button>
        <Dropdown.Popover placement="bottom start" className="min-w-56">
          <Dropdown.Menu
            className="max-h-80 overflow-y-auto"
            data-testid={`genre-management-tmdb-menu-${genre.id}`}
          >
            {tmdb.mappingsStatus !== "ready" ? (
              <Dropdown.Item id="mappings-status" isDisabled>
                {t(`genre_management.mappings_${tmdb.mappingsStatus}`)}
              </Dropdown.Item>
            ) : (
              <>
                {mappings.length > 0 && (
                  <>
                    <Dropdown.Section>
                      <Header>{t("genre_management.remove_mapping")}</Header>
                      {mappings.map((mapping) => (
                        <Dropdown.Item key={mapping.id} id={`remove:${mapping.id}`} variant="danger" onAction={() => tmdb.onRemove(mapping.id)}>
                          {t(`genre_management.tmdb_scope_${mapping.scope}`)} · {mapping.label}
                        </Dropdown.Item>
                      ))}
                    </Dropdown.Section>
                    <Separator />
                  </>
                )}
                {tmdbGenreScopes.map((scope) => {
                  const catalog = tmdb.catalogs[scope];
                  const status = catalog?.status ?? "loading";
                  const genres = catalog?.status === "ready" ? catalog.genres : [];
                  return (
                    <Dropdown.Section key={scope}>
                      <Header>{t(`genre_management.tmdb_catalog_${scope}`)}</Header>
                      {genres.length ? genres.map((item) => {
                        const identity = `${scope}:${item.id}`;
                        const count = mappingCounts[identity] ?? 0;
                        const mappedToThisGenre = mappings.some((mapping) => mapping.scope === scope && mapping.providerKey === String(item.id));
                        return (
                          <Dropdown.Item
                            key={item.id}
                            id={identity}
                            isDisabled={mappedToThisGenre}
                            onAction={() => tmdb.onAssign(genre.id, item)}
                          >
                            {count > 0 ? (
                              <>
                                <span>{item.name}</span>
                                <Chip className="text-center" size="md" variant="soft" color="accent">{count}</Chip>
                              </>
                            ) : (
                              <span>{item.name}</span>
                            )}
                          </Dropdown.Item>
                        );
                      }) : (
                        <Dropdown.Item id={`${scope}:status`} isDisabled>
                          {t(`genre_management.catalog_${status === "ready" ? "empty" : status}`)}
                        </Dropdown.Item>
                      )}
                    </Dropdown.Section>
                  );
                })}
              </>
            )}
          </Dropdown.Menu>
        </Dropdown.Popover>
      </Dropdown>
    </div>
  );
}

export function GenreManagementTable({
  genres,
  editingGenreId,
  editingName,
  isPending = false,
  onBeginRename,
  onRenameNameChange,
  onRename,
  onCancelRename,
  onDelete,
  providerMappings = [],
  tmdb,
}: GenreManagementTableProps) {
  const { t } = useTranslation();
  const mappingCounts = providerMappings.reduce<Record<string, number>>((counts, mapping) => {
    const key = `${mapping.scope}:${mapping.providerKey}`;
    counts[key] = (counts[key] ?? 0) + 1;
    return counts;
  }, {});

  return (
    <div className="w-full overflow-x-auto" data-testid="genre-management-table">
      <Table className="w-full">
        <Table.ScrollContainer>
          <Table.Content
            aria-label={t("genre_management.title")}
            className="w-full min-w-[560px]"
          >
            <Table.Header>
              <Table.Column isRowHeader>{t("genre_management.name")}</Table.Column>
              <Table.Column className="text-center">
                {t("genre_management.movie_count")}
              </Table.Column>
              {tmdb && <Table.Column>{t("genre_management.tmdb")}</Table.Column>}
              <Table.Column>{t("genre_management.actions")}</Table.Column>
            </Table.Header>
            <Table.Body>
              {genres.map((genre) => (
                <Table.Row key={genre.id} id={genre.id}>
                  <Table.Cell>
                    {editingGenreId === genre.id ? (
                      <form
                        className="flex gap-2"
                        data-testid={`genre-management-edit-form-${genre.id}`}
                        onSubmit={(event) => {
                          event.preventDefault();
                          onRename(genre.id);
                        }}
                      >
                        <input
                          aria-label={t("genre_management.name")}
                          className="min-h-9 min-w-0 rounded-lg border border-border bg-background px-2"
                          data-testid={`genre-management-edit-input-${genre.id}`}
                          maxLength={255}
                          required
                          value={editingName}
                          onChange={(event) => onRenameNameChange(event.target.value)}
                        />
                        <Button
                          data-testid={`genre-management-save-${genre.id}`}
                          size="sm"
                          type="submit"
                          isPending={isPending}
                        >
                          {t("genre_management.save")}
                        </Button>
                        <Button
                          data-testid={`genre-management-rename-${genre.id}`}
                          size="sm"
                          type="button"
                          variant="outline"
                          isDisabled={isPending}
                          onPress={onCancelRename}
                        >
                          {t("common.discard")}
                        </Button>
                      </form>
                    ) : (
                      <span data-testid={`genre-management-row-${genre.id}`}>{genre.name}</span>
                    )}
                  </Table.Cell>
                  <Table.Cell className="text-center tabular-nums">{genre.movieCount}</Table.Cell>
                  {tmdb && (
                    <Table.Cell>
                      <TmdbMappingCell
                        genre={genre}
                        mappings={providerMappings.filter((mapping) => mapping.genreId === genre.id)}
                        tmdb={tmdb}
                        isPending={isPending}
                        mappingCounts={mappingCounts}
                      />
                    </Table.Cell>
                  )}
                  <Table.Cell>
                    {editingGenreId !== genre.id && (
                      <div className="flex flex-wrap gap-2">
                        <Button
                          data-testid={`genre-management-rename-${genre.id}`}
                          size="sm"
                          variant="outline"
                          isDisabled={isPending}
                          onPress={() => onBeginRename(genre)}
                        >
                          {t("genre_management.rename")}
                        </Button>
                        <Button
                          data-testid={`genre-management-delete-${genre.id}`}
                          size="sm"
                          variant="danger-soft"
                          isDisabled={isPending || genre.movieCount > 0 || providerMappings.some((mapping) => mapping.genreId === genre.id)}
                          onPress={() => onDelete(genre)}
                        >
                          {t("common.delete")}
                        </Button>
                      </div>
                    )}
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Content>
        </Table.ScrollContainer>
      </Table>
      {genres.length === 0 && (
        <p className="py-6 text-center text-sm text-muted">{t("genre_management.empty")}</p>
      )}
    </div>
  );
}
