"use client";

import { Button, Table } from "@heroui/react";
import { useTranslation } from "react-i18next";

export interface GenreManagementRow {
  id: number;
  name: string;
  movieCount: number;
}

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
}: GenreManagementTableProps) {
  const { t } = useTranslation();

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
                          isDisabled={isPending || genre.movieCount > 0}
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
