"use client";

import { Button, Table } from "@heroui/react";
import { GenreMappingDropdown, type GenreManagementProviderMapping } from "./genre-mapping-dropdown";
import { useTranslation } from "react-i18next";

export interface GenreManagementRow {
  id: number;
  name: string;
  movieCount: number;
}

export type { GenreManagementProviderMapping } from "./genre-mapping-dropdown";

export const tmdbGenreScopes = ["movie", "tv"] as const;
type TmdbScope = (typeof tmdbGenreScopes)[number];

export interface GenreManagementProviderGenre {
  id: number;
  name: string;
  scope: TmdbScope;
}

export interface GenreManagementPlexGenre {
  id: string;
  name: string;
  scope: string;
  sectionTitle?: string;
  sectionType?: string;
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
  plexMappings?: Array<GenreManagementProviderMapping & { genreId: number }>;
  plex?: {
    genres: GenreManagementPlexGenre[];
    status: "loading" | "error" | "ready";
    mappingsStatus: "loading" | "error" | "ready";
    onOpen: () => void;
    onAssign: (genreId: number, providerGenre: GenreManagementPlexGenre) => void;
    onRemove: (mappingId: number) => void;
  };
  tmdb?: {
    catalogs: Partial<Record<TmdbScope, GenreManagementCatalog>>;
    mappingsStatus: "loading" | "error" | "ready";
    onOpen: () => void;
    onAssign: (genreId: number, providerGenre: GenreManagementProviderGenre) => void;
    onRemove: (mappingId: number) => void;
  };
}

function countMappings(mappings: GenreManagementProviderMapping[]) {
  return mappings.reduce<Record<string, number>>((counts, mapping) => {
    const key = `${mapping.scope}:${mapping.providerKey}`;
    counts[key] = (counts[key] ?? 0) + 1;
    return counts;
  }, {});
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
  plexMappings = [],
  plex,
  tmdb,
}: GenreManagementTableProps) {
  const { t } = useTranslation();
  const tmdbCounts = countMappings(providerMappings);
  const plexCounts = countMappings(plexMappings);
  const tmdbSections = tmdbGenreScopes.map((scope) => {
    const catalog = tmdb?.catalogs[scope];
    return {
      scope,
      heading: t(`genre_management.tmdb_catalog_${scope}`),
      label: t(`genre_management.tmdb_scope_${scope}`),
      color: scope === "tv" ? "accent" as const : "default" as const,
      status: catalog?.status ?? "loading" as const,
      genres: catalog?.status === "ready" ? catalog.genres : undefined,
    };
  });
  const plexSections = new Map<string, {
    scope: string;
    label: string;
    heading: string;
    color: "accent" | "default";
    status: "ready";
    genres: GenreManagementPlexGenre[];
  }>();
  for (const item of plex?.genres ?? []) {
    const section = plexSections.get(item.scope);
    if (section) {
      section.genres.push(item);
    } else {
      const label = item.sectionTitle || t("genre_management.plex_section", { id: item.scope });
      plexSections.set(item.scope, {
        scope: item.scope,
        label,
        heading: label,
        color: item.sectionType === "show" ? "accent" : "default",
        status: "ready",
        genres: [item],
      });
    }
  }
  const plexCatalogs = [...plexSections.values()];

  return (
    <div
      className="genre-management-table w-full overflow-x-auto"
      data-testid="genre-management-table"
      data-provider-columns={tmdb && plex ? "both" : undefined}
    >
      <Table className="w-full">
        <Table.ScrollContainer>
          <Table.Content
            aria-label={t("genre_management.title")}
            className="w-full min-w-[560px]"
          >
            <Table.Header>
              <Table.Column className="text-center" isRowHeader>{t("genre_management.name")}</Table.Column>
              <Table.Column className="text-center whitespace-nowrap">
                {t("genre_management.movie_count")}
              </Table.Column>
              {tmdb && <Table.Column>{t("genre_management.tmdb")}</Table.Column>}
              {plex && <Table.Column>{t("genre_management.plex")}</Table.Column>}
              <Table.Column>{t("genre_management.actions")}</Table.Column>
            </Table.Header>
            <Table.Body>
              {genres.map((genre) => (
                <Table.Row key={genre.id} id={genre.id}>
                  <Table.Cell className="content-center text-center align-middle">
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
                  <Table.Cell className="content-center text-center align-middle whitespace-nowrap tabular-nums">
                    {genre.movieCount}
                  </Table.Cell>
                  {tmdb && (
                    <Table.Cell className="min-w-0 align-top [overflow-wrap:anywhere]">
                      <GenreMappingDropdown
                        testId={`genre-management-tmdb-${genre.id}`}
                        menuTestId={`genre-management-tmdb-menu-${genre.id}`}
                        genreName={genre.name}
                        mappings={providerMappings.filter((mapping) => mapping.genreId === genre.id)}
                        isPending={isPending}
                        sections={tmdbSections}
                        mappingCounts={tmdbCounts}
                        mappingsStatus={tmdb.mappingsStatus}
                        onOpen={tmdb.onOpen}
                        onAssign={(item) => tmdb.onAssign(genre.id, item)}
                        onRemove={tmdb.onRemove}
                      />
                    </Table.Cell>
                  )}
                  {plex && (
                    <Table.Cell className="min-w-0 align-top [overflow-wrap:anywhere]">
                      <GenreMappingDropdown
                        testId={`genre-management-plex-${genre.id}`}
                        menuTestId={`genre-management-plex-menu-${genre.id}`}
                        genreName={genre.name}
                        mappings={plexMappings.filter((mapping) => mapping.genreId === genre.id)}
                        isPending={isPending}
                        sections={plexCatalogs}
                        mappingCounts={plexCounts}
                        mappingsStatus={plex.mappingsStatus}
                        catalogStatus={plex.status}
                        onOpen={plex.onOpen}
                        onAssign={(item) => plex.onAssign(genre.id, item)}
                        onRemove={plex.onRemove}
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
                          isDisabled={isPending || genre.movieCount > 0 || [...providerMappings, ...plexMappings].some((mapping) => mapping.genreId === genre.id)}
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
