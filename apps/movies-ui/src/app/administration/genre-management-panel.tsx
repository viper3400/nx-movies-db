"use client";

import { Button } from "@heroui/react";
import { GenreManagementTable, tmdbGenreScopes, type GenreManagementCatalog } from "@nx-movies-db/shared-ui";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { showAppToast } from "../../lib/app-toast";
import {
  addGenre,
  removeUnusedGenre,
  updateGenreName,
  assignTmdbGenreMapping,
  getTmdbGenreMappings,
  getTmdbGenres,
  unassignTmdbGenreMapping,
  type ProviderGenreMapping,
  type TmdbGenre,
  type ManagedGenre,
  getPlexGenres,
  getPlexGenreMappings,
  assignPlexGenreMapping,
  unassignPlexGenreMapping,
  type PlexGenre,
} from "../services/actions/genreManagement";

export function GenreManagementPanel({ genres }: { genres: ManagedGenre[] }) {
  const { t } = useTranslation();
  const [managedGenres, setManagedGenres] = useState(genres);
  const [name, setName] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingName, setEditingName] = useState("");
  const [pending, setPending] = useState(false);
  const [mappings, setMappings] = useState<ProviderGenreMapping[]>([]);
  const [mappingsStatus, setMappingsStatus] = useState<"loading" | "error" | "ready">("loading");
  const [catalogs, setCatalogs] = useState<Partial<Record<TmdbGenre["scope"], GenreManagementCatalog>>>({});
  const loadingScopes = useRef(new Set<TmdbGenre["scope"]>());
  const [plexGenres, setPlexGenres] = useState<PlexGenre[]>([]);
  const [plexMappings, setPlexMappings] = useState<ProviderGenreMapping[]>([]);
  const [plexStatus, setPlexStatus] = useState<"loading" | "error" | "ready">("loading");
  const [plexMappingsStatus, setPlexMappingsStatus] = useState<"loading" | "error" | "ready">("loading");
  const loadingPlexCatalog = useRef(false);

  useEffect(() => {
    void refreshMappings();
    void refreshPlexMappings();
    void loadPlexGenres();
  }, []);

  async function refreshMappings() {
    setMappingsStatus("loading");
    try {
      const result = await getTmdbGenreMappings();
      if (!result.ok) throw new Error(result.error);
      setMappings(result.data);
      setMappingsStatus("ready");
    } catch {
      setMappingsStatus("error");
    }
  }

  async function refreshPlexMappings() {
    setPlexMappingsStatus("loading");
    try {
      const result = await getPlexGenreMappings();
      if (!result.ok) throw new Error(result.error);
      setPlexMappings(result.data);
      setPlexMappingsStatus("ready");
    } catch {
      setPlexMappingsStatus("error");
    }
  }

  async function loadPlexGenres() {
    if (plexStatus === "ready" || loadingPlexCatalog.current) return;
    loadingPlexCatalog.current = true;
    setPlexStatus("loading");
    try {
      const catalog = await getPlexGenres();
      if (!catalog.ok) throw new Error(catalog.error);
      setPlexGenres(catalog.data);
      setPlexStatus("ready");
    } catch {
      setPlexStatus("error");
    } finally {
      loadingPlexCatalog.current = false;
    }
  }

  async function mapPlexGenre(genreId: number, genre: PlexGenre) {
    setPending(true);
    try {
      const result = await assignPlexGenreMapping(genre.scope, genre.id, genre.name, genreId);
      if (!result.ok) throw new Error(result.error);
      setPlexMappings((current) => [...current, result.data]);
    } catch (error) {
      showAppToast({ title: t("genre_management.error_title"), description: error instanceof Error ? error.message : String(error), severity: "danger" });
    } finally { setPending(false); }
  }

  async function unmapPlexGenre(mappingId: number) {
    setPending(true);
    try {
      const result = await unassignPlexGenreMapping(mappingId);
      if (!result.ok) throw new Error(result.error);
      setPlexMappings((current) => current.filter((mapping) => mapping.id !== mappingId));
    } catch (error) {
      showAppToast({ title: t("genre_management.error_title"), description: error instanceof Error ? error.message : String(error), severity: "danger" });
    } finally { setPending(false); }
  }

  async function loadCatalog(scope: TmdbGenre["scope"]) {
    if (catalogs[scope]?.status === "ready" || loadingScopes.current.has(scope)) return;
    loadingScopes.current.add(scope);
    setCatalogs((current) => ({ ...current, [scope]: { status: "loading" } }));
    try {
      const result = await getTmdbGenres(scope);
      if (!result.ok) throw new Error(result.error);
      setCatalogs((current) => ({
        ...current,
        [scope]: { status: "ready", genres: result.data.sort((a, b) => a.name.localeCompare(b.name)) },
      }));
    } catch {
      setCatalogs((current) => ({ ...current, [scope]: { status: "error" } }));
    } finally {
      loadingScopes.current.delete(scope);
    }
  }

  async function mapGenre(genreId: number, tmdbGenre: TmdbGenre) {
    setPending(true);
    try {
      const result = await assignTmdbGenreMapping(tmdbGenre.scope, String(tmdbGenre.id), tmdbGenre.name, genreId);
      if (!result.ok) throw new Error(result.error);
      setMappings((current) => [...current, result.data]);
    } catch (error) {
      showAppToast({ title: t("genre_management.error_title"), description: error instanceof Error ? error.message : String(error), severity: "danger" });
    } finally { setPending(false); }
  }

  async function unmapGenre(mappingId: number) {
    setPending(true);
    try {
      const result = await unassignTmdbGenreMapping(mappingId);
      if (!result.ok) throw new Error(result.error);
      setMappings((current) => current.filter((item) => item.id !== mappingId));
    } catch (error) {
      showAppToast({ title: t("genre_management.error_title"), description: error instanceof Error ? error.message : String(error), severity: "danger" });
    } finally { setPending(false); }
  }

  async function submitAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    try {
      const result = await addGenre(name);
      if (!result.ok) throw new Error(result.error);
      setManagedGenres((current) => [...current, result.data].sort((a, b) => a.name.localeCompare(b.name)));
      setName("");
      showAppToast({ title: t("genre_management.added_title"), description: result.data.name, severity: "success" });
    } catch (error) {
      showAppToast({
        title: t("genre_management.error_title"),
        description: error instanceof Error ? error.message : String(error),
        severity: "danger",
      });
    } finally {
      setPending(false);
    }
  }

  async function submitRename(id: number) {
    setPending(true);
    try {
      const result = await updateGenreName(id, editingName);
      if (!result.ok) throw new Error(result.error);
      setManagedGenres((current) =>
        current.map((genre) => (genre.id === id ? result.data : genre))
          .sort((a, b) => a.name.localeCompare(b.name)),
      );
      setEditingId(null);
      showAppToast({ title: t("genre_management.updated_title"), description: result.data.name, severity: "success" });
    } catch (error) {
      showAppToast({
        title: t("genre_management.error_title"),
        description: error instanceof Error ? error.message : String(error),
        severity: "danger",
      });
    } finally {
      setPending(false);
    }
  }

  async function deleteGenre(genre: ManagedGenre) {
    setPending(true);
    try {
      const result = await removeUnusedGenre(genre.id);
      if (!result.ok) throw new Error(result.error);
      setManagedGenres((current) => current.filter((item) => item.id !== genre.id));
      showAppToast({ title: t("genre_management.deleted_title"), description: genre.name, severity: "success" });
    } catch (error) {
      showAppToast({
        title: t("genre_management.error_title"),
        description: error instanceof Error ? error.message : String(error),
        severity: "danger",
      });
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="flex w-full min-w-0 flex-col gap-6">
      <header>
        <h1 className="text-2xl font-semibold">{t("genre_management.title")}</h1>
        <p className="mt-1 text-sm text-muted">{t("genre_management.description")}</p>
      </header>
      <form
        className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:items-end"
        onSubmit={submitAdd}
      >
        <label className="flex flex-1 flex-col gap-1 text-sm">
          {t("genre_management.name")}
          <input
            className="min-h-10 rounded-lg border border-border bg-background px-3"
            data-testid="genre-management-add-input"
            maxLength={255}
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <Button
          data-testid="genre-management-add-button"
          isPending={pending}
          type="submit"
        >
          {t("genre_management.add")}
        </Button>
      </form>
      <GenreManagementTable
        genres={managedGenres}
        editingGenreId={editingId}
        editingName={editingName}
        isPending={pending}
        onBeginRename={(genre) => {
          setEditingId(genre.id);
          setEditingName(genre.name);
        }}
        onRenameNameChange={setEditingName}
        onRename={submitRename}
        onCancelRename={() => setEditingId(null)}
        onDelete={deleteGenre}
        providerMappings={mappings}
        plexMappings={plexMappings}
        plex={{
          genres: plexGenres,
          status: plexStatus,
          mappingsStatus: plexMappingsStatus,
          onOpen: () => {
            if (plexMappingsStatus === "error") void refreshPlexMappings();
            void loadPlexGenres();
          },
          onAssign: mapPlexGenre,
          onRemove: unmapPlexGenre,
        }}
        tmdb={{
          catalogs,
          mappingsStatus,
          onOpen: () => {
            if (mappingsStatus === "error") void refreshMappings();
            for (const scope of tmdbGenreScopes) void loadCatalog(scope);
          },
          onAssign: mapGenre,
          onRemove: unmapGenre,
        }}
      />
    </section>
  );
}
