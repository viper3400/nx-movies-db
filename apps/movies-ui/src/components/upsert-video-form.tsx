"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  EditableFormWrapper,
  TmdbMetadataMergePanel,
  TmdbMetadataSearchPanel,
  UpsertVideoDataForm,
  UpsertVideoDataFormValues,
} from "@nx-movies-db/shared-ui";
import {
  getNextDiskIdSuggestion,
  getTmdbGenreMappings,
  getTmdbGenreMatches,
  mapTmdbMovieToVideoData,
  searchTmdbMovies,
  upsertVideoData,
  type TmdbMediaKind,
  type TmdbMetadataMergeCandidate,
  type TmdbMovieDetails,
  type TmdbGenreMapping,
  type TmdbSearchMovieResult,
} from "../app/services/actions";
import { useAvailableMediaAndGenres } from "../hooks/useAvailableMediaAndGenres";
import { useAvailableOwners } from "../hooks/useAvailableOwners";
import { Button, Card, Chip, type Key, Skeleton, Tooltip } from "@heroui/react";
import { getDiskIdShelfPrefix, normalizeDiskId } from "@nx-movies-db/shared-types";
import {
  applyTmdbMetadataMergeCandidates,
  getTmdbMetadataMergeCandidates,
} from "../app/services/actions/tmdbMetadataMapper";
import { useAppBasePath } from "../hooks/useAppBasePath";
import { showAppToast as showToast } from "../lib/app-toast";
import { navigateTo } from "../lib/navigate-to";

const STRING_FORM_FIELDS = [
  "md5",
  "title",
  "subtitle",
  "language",
  "diskid",
  "comment",
  "disklabel",
  "imdbID",
  "imgurl",
  "director",
  "actors",
  "country",
  "plot",
  "rating",
  "filename",
  "audio_codec",
  "video_codec",
  "custom1",
  "custom2",
  "custom3",
  "custom4",
] as const satisfies ReadonlyArray<keyof UpsertVideoDataFormValues>;

function normalizeOptionalDate(value: Date | null | undefined): Date | null {
  if (!(value instanceof Date)) {
    return null;
  }
  if (Number.isNaN(value.getTime())) {
    return null;
  }

  return new Date(Date.UTC(
    value.getUTCFullYear(),
    value.getUTCMonth(),
    value.getUTCDate(),
    0,
    0,
    0,
    0,
  ));
}

function normalizeOptionalString(value: string | null | undefined): string {
  return (value ?? "").replace(/\r\n/g, "\n");
}

export function normalizeVideoDataForForm(
  values: UpsertVideoDataFormValues,
  defaultOwnerId = 1,
): UpsertVideoDataFormValues {
  const normalized = { ...values };

  for (const field of STRING_FORM_FIELDS) {
    normalized[field] = normalizeOptionalString(normalized[field]);
  }

  normalized.filesize = normalized.filesize ?? null;
  normalized.filedate = normalizeOptionalDate(normalized.filedate);
  normalized.runtime = normalized.runtime ?? null;
  normalized.video_width = normalized.video_width ?? null;
  normalized.video_height = normalized.video_height ?? null;
  normalized.lastupdate = normalizeOptionalDate(normalized.lastupdate);
  normalized.created = normalizeOptionalDate(normalized.created);
  normalized.genreIds = normalized.genreIds ?? [];
  normalized.owner_id = normalized.owner_id ?? defaultOwnerId;

  return normalized;
}

function isTmdbDetailsError(value: TmdbMovieDetails | { error?: string }): value is { error?: string } {
  return "error" in value;
}

function normalizeGenreKey(value: string): string {
  return value.trim().toLocaleLowerCase();
}

function parseTmdbStoredReference(value: string | null | undefined): { mediaKind: TmdbMediaKind; id: number } | null {
  const match = value?.trim().match(/^tmdb:(movie|tv):(\d+)$/);
  if (!match) return null;

  const id = Number(match[2]);
  return Number.isInteger(id) && id > 0
    ? { mediaKind: match[1] as TmdbMediaKind, id }
    : null;
}

function getTmdbMergeBaseValues(values: UpsertVideoDataFormValues): UpsertVideoDataFormValues {
  if (values.id) return values;

  return {
    ...values,
    title: "",
    subtitle: "",
    language: "",
    country: "",
    rating: "",
    runtime: null,
    imdbID: "",
    year: 0,
    imgurl: "",
    director: "",
    actors: "",
    plot: "",
    istv: null,
    genreIds: [],
  };
}

export interface UpsertVideoFormProps {
  initialValues?: UpsertVideoDataFormValues;
  defaultOwnerId?: number;
}

export const UpsertVideoForm: React.FC<UpsertVideoFormProps> = ({
  initialValues,
  defaultOwnerId = 1,
}) => {
  const {
    availableMediaTypes,
    availableGenres,
    loadingMediaTypes,
    loadingGenres,
    mediaTypesError,
    genresError,
  } = useAvailableMediaAndGenres();
  const { availableOwners, loadingOwners, ownersError } = useAvailableOwners();
  const [saveError, setSaveError] = useState<string | null>(null);

  const defaults: UpsertVideoDataFormValues = useMemo(
    () =>
      normalizeVideoDataForForm(
        initialValues ?? {
          id: null,
          title: "",
          subtitle: "",
          language: "en",
          country: "",
          rating: "",
          runtime: null,
          imdbID: "",
          filename: "",
          video_width: null,
          video_height: null,
          year: new Date().getFullYear(),
          istv: 0,
          lastupdate: null,
          mediatype: 1,
          owner_id: defaultOwnerId,
          genreIds: [],
        },
        defaultOwnerId,
      ),
    [defaultOwnerId, initialValues]
  );

  useEffect(() => {
    const lookupError = mediaTypesError ?? genresError ?? ownersError;
    if (!lookupError) return;
    showToast({
      title: "Lookup fehlgeschlagen",
      description: lookupError.message,
      severity: "danger",
    });
  }, [mediaTypesError, genresError, ownersError]);

  const readOnlyFields = {
    id: true,
    md5: true,
    filesize: true,
    filedate: true,
    audio_codec: true,
    video_codec: true,
    video_width: true,
    video_height: true,
    lastupdate: true,
    created: true,
    mediatype: loadingMediaTypes,
    owner_id: loadingOwners,
    genreIds: loadingGenres,
  } as const;

  const showLookupSkeletons = loadingMediaTypes || loadingGenres || loadingOwners;

  return (
    <EditableFormWrapper<UpsertVideoDataFormValues>
      initialValues={defaults}
      frame="content"
      isSaveDisabled={(values) => !values.title?.trim()}
      onSave={async (values) => {
        const creatingNewRecord = !values.id;
        try {
          setSaveError(null);
          const result = await upsertVideoData(values);
          const savedValues = normalizeVideoDataForForm(
            {
              ...values,
              ...result,
              id: result?.id ?? values.id,
            },
            defaultOwnerId,
          );
          showToast({
            title: "Video gespeichert",
            description: result?.title ?? values.title ?? `Eintrag #${result?.id ?? values.id ?? "?"}`,
            severity: "success",
          });

          if (creatingNewRecord && result?.id) {
            const editPath = `/edit/${result.id}`;
            navigateTo(editPath);
          }

          return savedValues;
        } catch (error) {
          const message = error instanceof Error ? error.message : "Unbekannter Fehler beim Speichern";
          setSaveError(message);
          showToast({
            title: "Konnte nicht speichern",
            description: message,
            severity: "danger",
          });
          throw error;
        }
      }}
    >
      {({ values, onChange, readOnly, dirty, changedFields, saving }) => (
        <UpsertVideoFormContent
          values={values}
          onChange={onChange}
          readOnly={readOnly}
          dirty={dirty}
          changedFields={changedFields}
          saving={saving}
          saveError={saveError}
          readOnlyFields={readOnlyFields}
          showLookupSkeletons={showLookupSkeletons}
          loadingMediaTypes={loadingMediaTypes}
          loadingGenres={loadingGenres}
          loadingOwners={loadingOwners}
          genresError={genresError}
          availableMediaTypes={availableMediaTypes}
          availableGenres={availableGenres}
          availableOwners={availableOwners}
        />
      )}
    </EditableFormWrapper>
  );
};

function UpsertVideoFormContent({
  values,
  onChange,
  readOnly,
  dirty,
  changedFields,
  saving,
  saveError,
  readOnlyFields,
  showLookupSkeletons,
  loadingMediaTypes,
  loadingGenres,
  loadingOwners,
  genresError,
  availableMediaTypes,
  availableGenres,
  availableOwners,
}: {
  values: UpsertVideoDataFormValues;
  onChange: (values: UpsertVideoDataFormValues) => void;
  readOnly: boolean;
  dirty: boolean;
  changedFields: string[];
  saving: boolean;
  saveError: string | null;
  readOnlyFields: Partial<Record<keyof UpsertVideoDataFormValues, boolean>>;
  showLookupSkeletons: boolean;
  loadingMediaTypes: boolean;
  loadingGenres: boolean;
  loadingOwners: boolean;
  genresError: Error | null;
  availableMediaTypes: Array<{ label: string; value: string }>;
  availableGenres: Array<{ label: string; value: string }>;
  availableOwners: Array<{ label: string; value: string }>;
}) {
  const fieldLabels: Partial<Record<keyof UpsertVideoDataFormValues, string>> = {
    title: "Title",
    subtitle: "Subtitle",
    language: "Language",
    diskid: "Disk ID",
    comment: "Comment",
    disklabel: "Disk Label",
    imdbID: "IMDb ID",
    year: "Year",
    imgurl: "Image URL",
    director: "Director",
    actors: "Actors",
    runtime: "Runtime",
    country: "Country",
    plot: "Plot",
    rating: "Rating",
    filename: "Filename",
    filesize: "Filesize",
    filedate: "File Date",
    audio_codec: "Audio Codec",
    video_codec: "Video Codec",
    video_width: "Video Width",
    video_height: "Video Height",
    istv: "TV Series",
    mediatype: "Media Type",
    owner_id: "Owner",
    genreIds: "Genres",
    custom1: "Custom 1",
    custom2: "Custom 2",
    custom3: "Custom 3",
    custom4: "Background URL",
    created: "Created",
    lastupdate: "Last Update",
  };
  const changedFieldLabelText = changedFields
    .map((field) => fieldLabels[field as keyof UpsertVideoDataFormValues] ?? field)
    .join(", ");
  const { appBasePath } = useAppBasePath();
  const [diskIdSuggestion, setDiskIdSuggestion] = useState<string | null>(null);
  const [loadingDiskIdSuggestion, setLoadingDiskIdSuggestion] = useState(false);
  const [tmdbPanelOpen, setTmdbPanelOpen] = useState(!values.id);
  const [tmdbMediaKind, setTmdbMediaKind] = useState<TmdbMediaKind>(values.istv === 1 ? "tv" : "movie");
  const [tmdbQuery, setTmdbQuery] = useState(values.title ?? "");
  const [tmdbResults, setTmdbResults] = useState<TmdbSearchMovieResult[]>([]);
  const [tmdbSelectedMovie, setTmdbSelectedMovie] = useState<TmdbMovieDetails | null>(null);
  const [tmdbSelectedBackdropUrl, setTmdbSelectedBackdropUrl] = useState<string | null>(null);
  const [tmdbMergeCandidates, setTmdbMergeCandidates] = useState<TmdbMetadataMergeCandidate[]>([]);
  const [tmdbManualGenreOverrides, setTmdbManualGenreOverrides] = useState<Record<string, number>>({});
  const [tmdbGenreMappings, setTmdbGenreMappings] = useState<TmdbGenreMapping[]>([]);
  const [tmdbGenrePickerTmdbGenre, setTmdbGenrePickerTmdbGenre] = useState<string | null>(null);
  const [tmdbSearching, setTmdbSearching] = useState(false);
  const [tmdbLoadingDetails, setTmdbLoadingDetails] = useState(false);
  const [tmdbHasSearched, setTmdbHasSearched] = useState(false);
  const [tmdbError, setTmdbError] = useState<string | null>(null);
  const normalizedDiskId = normalizeDiskId(values.diskid);
  const diskIdShelfPrefix = getDiskIdShelfPrefix(values.diskid);
  const tmdbSelectedGenreMatches = useMemo(
    () => tmdbSelectedMovie
      ? getTmdbGenreMatches(
        tmdbSelectedMovie.genres,
        availableGenres,
        tmdbManualGenreOverrides,
        tmdbGenreMappings,
        tmdbSelectedMovie.tmdbGenreIds,
        tmdbSelectedMovie.mediaKind,
      )
      : [],
    [availableGenres, tmdbGenreMappings, tmdbManualGenreOverrides, tmdbSelectedMovie]
  );
  const tmdbStoredReference = useMemo(
    () => parseTmdbStoredReference(values.imdbID),
    [values.imdbID]
  );

  useEffect(() => {
    setTmdbPanelOpen(!values.id);
  }, [values.id]);

  useEffect(() => {
    let cancelled = false;
    void getTmdbGenreMappings()
      .then((mappings) => {
        if (!cancelled) setTmdbGenreMappings(mappings);
      })
      .catch(() => {
        // An unavailable mapping list leaves genres eligible for the one-time manual picker.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    if (!diskIdShelfPrefix || readOnly) {
      setDiskIdSuggestion(null);
      setLoadingDiskIdSuggestion(false);
      return;
    }

    setLoadingDiskIdSuggestion(true);
    const timeoutId = window.setTimeout(() => {
      getNextDiskIdSuggestion(diskIdShelfPrefix, values.id)
        .then((result) => {
          if (cancelled) return;
          const suggestion = result.nextDiskIdSuggestion;
          setDiskIdSuggestion(suggestion && suggestion !== normalizedDiskId ? suggestion : null);
        })
        .catch((error) => {
          if (cancelled) return;
          setDiskIdSuggestion(null);
          showToast({
            title: "Disk-ID-Vorschlag fehlgeschlagen",
            description: error instanceof Error ? error.message : "Unbekannter Fehler",
            severity: "warning",
          });
        })
        .finally(() => {
          if (!cancelled) setLoadingDiskIdSuggestion(false);
        });
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [diskIdShelfPrefix, normalizedDiskId, readOnly, values.id]);

  useEffect(() => {
    if (!tmdbSelectedMovie) {
      setTmdbMergeCandidates([]);
      return;
    }

    const tmdbDraft = mapTmdbMovieToVideoData(
      tmdbSelectedMovie,
      availableGenres,
      tmdbManualGenreOverrides,
      tmdbSelectedBackdropUrl,
      tmdbGenreMappings,
    );
    const nextCandidates = getTmdbMetadataMergeCandidates(getTmdbMergeBaseValues(values), tmdbDraft);
    setTmdbMergeCandidates((previousCandidates) =>
      nextCandidates.map((candidate) => {
        const previousCandidate = previousCandidates.find((item) => item.field === candidate.field);
        return previousCandidate
          ? { ...candidate, selected: previousCandidate.selected }
          : candidate;
      })
    );
  }, [availableGenres, tmdbGenreMappings, tmdbManualGenreOverrides, tmdbSelectedMovie, tmdbSelectedBackdropUrl, values]);

  const handleTmdbSearch = async () => {
    const trimmedQuery = tmdbQuery.trim();
    if (!trimmedQuery) return;

    setTmdbSearching(true);
    setTmdbError(null);
    setTmdbSelectedMovie(null);
    setTmdbSelectedBackdropUrl(null);
    setTmdbMergeCandidates([]);
    setTmdbManualGenreOverrides({});
    setTmdbGenrePickerTmdbGenre(null);

    try {
      const movies = await searchTmdbMovies({
        query: trimmedQuery,
        mediaKind: tmdbMediaKind,
      });
      setTmdbResults(movies);
      setTmdbHasSearched(true);
    } catch (error) {
      const message = error instanceof Error ? error.message : "TMDB search failed.";
      setTmdbError(message);
      showToast({
        title: "TMDB-Suche fehlgeschlagen",
        description: message,
        severity: "danger",
      });
    } finally {
      setTmdbSearching(false);
    }
  };

  const loadTmdbDetails = async (mediaKind: TmdbMediaKind, id: number): Promise<boolean> => {
    setTmdbLoadingDetails(true);
    setTmdbError(null);

    try {
      const response = await fetch(`${appBasePath ?? ""}/api/tmdb/${mediaKind}/${id}`, {
        cache: "no-store",
      });
      const result = await response.json() as TmdbMovieDetails | { error?: string };

      if (isTmdbDetailsError(result)) {
        throw new Error(result.error ?? `TMDB details failed with status ${response.status}.`);
      }
      if (!response.ok) {
        throw new Error(`TMDB details failed with status ${response.status}.`);
      }
      if (!result || typeof result !== "object" || !("id" in result) || !("title" in result)) {
        throw new Error("TMDB returned no usable match.");
      }

      setTmdbSelectedMovie(result);
      setTmdbSelectedBackdropUrl(result.backdropUrl ?? result.backdropCandidates?.[0]?.url ?? null);
      setTmdbManualGenreOverrides({});
      setTmdbGenrePickerTmdbGenre(null);
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : "TMDB details failed.";
      setTmdbError(message);
      showToast({
        title: "TMDB-Details fehlgeschlagen",
        description: message,
        severity: "danger",
      });
      return false;
    } finally {
      setTmdbLoadingDetails(false);
    }
  };

  const handleTmdbSelect = async (movie: TmdbSearchMovieResult) => {
    await loadTmdbDetails(movie.mediaKind, movie.id);
  };

  useEffect(() => {
    if (values.id || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const title = params.get("title")?.trim() ?? "";
    const mediaKind = params.get("mediaKind") === "tv" ? "tv" : "movie";
    const rawId = params.get("tmdbId");
    const tmdbId = rawId && /^\d+$/.test(rawId) && Number(rawId) > 0 ? Number(rawId) : null;
    if (!title && !tmdbId) return;

    setTmdbQuery(title);
    setTmdbMediaKind(mediaKind);
    setTmdbPanelOpen(true);
    let cancelled = false;
    const searchByTitle = async () => {
      if (!title) {
        setTmdbHasSearched(true);
        setTmdbResults([]);
        setTmdbError("Enter a title to search TMDB.");
        return;
      }
      setTmdbSearching(true);
      setTmdbError(null);
      try {
        const results = await searchTmdbMovies({ query: title, mediaKind });
        if (!cancelled) {
          setTmdbResults(results);
          setTmdbHasSearched(true);
        }
      } catch (error) {
        if (!cancelled) {
          setTmdbError(error instanceof Error ? error.message : "TMDB search failed.");
          setTmdbHasSearched(true);
        }
      } finally {
        if (!cancelled) setTmdbSearching(false);
      }
    };

    if (tmdbId) {
      void loadTmdbDetails(mediaKind, tmdbId).then((loaded) => {
        if (!loaded && !cancelled) void searchByTitle();
      });
    } else {
      void searchByTitle();
    }
    return () => { cancelled = true; };
  }, [values.id]);

  const handleTmdbPanelToggle = () => {
    const nextOpen = !tmdbPanelOpen;
    setTmdbPanelOpen(nextOpen);

    if (nextOpen && tmdbStoredReference) {
      setTmdbMediaKind(tmdbStoredReference.mediaKind);
      setTmdbSelectedMovie(null);
      setTmdbSelectedBackdropUrl(null);
      setTmdbMergeCandidates([]);
      setTmdbManualGenreOverrides({});
      setTmdbGenrePickerTmdbGenre(null);
      void loadTmdbDetails(tmdbStoredReference.mediaKind, tmdbStoredReference.id);
    }
  };

  const handleTmdbCandidateSelectionChange = (field: string, selected: boolean) => {
    setTmdbMergeCandidates((candidates) =>
      candidates.map((candidate) =>
        candidate.field === field
          ? { ...candidate, selected }
          : candidate
      )
    );
  };

  const resetTmdbRefresh = () => {
    setTmdbSelectedMovie(null);
    setTmdbSelectedBackdropUrl(null);
    setTmdbMergeCandidates([]);
    setTmdbManualGenreOverrides({});
    setTmdbGenrePickerTmdbGenre(null);
    setTmdbResults([]);
    setTmdbHasSearched(false);
    setTmdbError(null);
    setTmdbPanelOpen(false);
  };

  const handleTmdbManualGenreSelection = (selection: Key | null) => {
    if (!selection || !tmdbGenrePickerTmdbGenre) return;
    const key = String(selection);
    if (!key) return;

    setTmdbManualGenreOverrides((overrides) => ({
      ...overrides,
      [normalizeGenreKey(tmdbGenrePickerTmdbGenre)]: Number(key),
    }));
    setTmdbGenrePickerTmdbGenre(null);
  };

  const handleTmdbApplySelected = () => {
    onChange(applyTmdbMetadataMergeCandidates(values, tmdbMergeCandidates));
    resetTmdbRefresh();
    showToast({
      title: "TMDB-Metadaten übernommen",
      description: "Die ausgewählten Felder wurden in den Entwurf übernommen.",
      severity: "success",
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-sm text-default-500">
        <span>
          <span data-testid="upsert-video-form-record-label">
            {values.id ? `Video #${values.id}` : "Neuer Eintrag"}
          </span>
        </span>
        <Tooltip
          delay={0}
          isDisabled={!dirty || !changedFieldLabelText}
        >
          <button
            type="button"
            className="inline-flex cursor-help bg-transparent p-0 text-left text-inherit"
          >
            <Chip
              data-testid="upsert-video-form-save-status"
              size="sm"
              color={saving ? "accent" : dirty ? "warning" : "success"}
              variant={saving ? "primary" : "tertiary"}
            >
              {saving ? "Speichere..." : dirty ? "Änderungen vorhanden" : "Alle Änderungen gespeichert"}
            </Chip>
          </button>
          <Tooltip.Content>
            {changedFieldLabelText ? `Changed: ${changedFieldLabelText}` : null}
          </Tooltip.Content>
        </Tooltip>
      </div>

      {showLookupSkeletons && (
        <div className="grid gap-2 sm:grid-cols-2" aria-live="polite">
          {loadingMediaTypes && <Skeleton className="h-12 w-full rounded-[14px]" />}
          {loadingGenres && <Skeleton className="h-12 w-full rounded-[14px]" />}
          {loadingOwners && <Skeleton className="h-12 w-full rounded-[14px] sm:col-span-2" />}
        </div>
      )}

      {saveError && (
        <Card className="rounded-sm border border-danger/20 bg-danger/10 shadow-sm">
          <Card.Content className="text-sm text-danger">
            <p className="font-medium">Konnte nicht speichern</p>
            <p>{saveError}</p>
          </Card.Content>
        </Card>
      )}

      <div className="space-y-3 rounded-[8px] border border-default-200 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold">
              {values.id ? "TMDB refresh" : "TMDB import"}
            </h2>
            <p className="text-sm text-default-500">Search and apply selected metadata to this draft.</p>
          </div>
          {values.id && (
            <Button
              data-testid="tmdb-refresh-toggle"
              size="sm"
              variant="secondary"
              onPress={handleTmdbPanelToggle}
            >
              {tmdbPanelOpen ? "Hide" : "Refresh metadata"}
            </Button>
          )}
        </div>

        {tmdbPanelOpen && (
          <div data-testid="tmdb-refresh-panel" className="space-y-3">
            {tmdbSelectedMovie ? (
              <div className="flex justify-end">
                <Button
                  data-testid="tmdb-review-back-to-search"
                  size="sm"
                  variant="secondary"
                  onPress={() => {
                    setTmdbSelectedMovie(null);
                    setTmdbSelectedBackdropUrl(null);
                    setTmdbMergeCandidates([]);
                    setTmdbManualGenreOverrides({});
                    setTmdbGenrePickerTmdbGenre(null);
                    setTmdbError(null);
                  }}
                >
                  Choose another TMDB result
                </Button>
              </div>
            ) : (
              <TmdbMetadataSearchPanel
                query={tmdbQuery}
                mediaKind={tmdbMediaKind}
                results={tmdbResults}
                isSearching={tmdbSearching}
                hasSearched={tmdbHasSearched}
                errorMessage={tmdbError}
                onQueryChange={setTmdbQuery}
                onMediaKindChange={(mediaKind) => {
                  setTmdbMediaKind(mediaKind);
                  setTmdbSelectedMovie(null);
                  setTmdbSelectedBackdropUrl(null);
                  setTmdbMergeCandidates([]);
                  setTmdbManualGenreOverrides({});
                  setTmdbGenrePickerTmdbGenre(null);
                  setTmdbResults([]);
                  setTmdbHasSearched(false);
                }}
                onSearch={handleTmdbSearch}
                onSelect={(movie) => void handleTmdbSelect(movie)}
                queryTestId="tmdb-refresh-query"
                mediaKindTestId="tmdb-refresh-media-kind"
                submitTestId="tmdb-refresh-search-submit"
              />
            )}

            {tmdbLoadingDetails ? (
              <div
                data-testid="tmdb-refresh-details-loading"
                className="flex min-h-32 items-center justify-center rounded-[8px] border border-default-200 text-sm text-default-500"
              >
                Loading details...
              </div>
            ) : tmdbSelectedMovie ? (
              <TmdbMetadataMergePanel
                candidates={tmdbMergeCandidates}
                tmdbImdbId={tmdbSelectedMovie.imdbId}
                backdropCandidates={tmdbSelectedMovie.backdropCandidates}
                selectedBackdropUrl={tmdbSelectedBackdropUrl}
                genreMatches={tmdbSelectedGenreMatches}
                availableGenres={availableGenres}
                loadingGenres={loadingGenres}
                genresErrorMessage={genresError?.message}
                genrePickerTmdbGenre={tmdbGenrePickerTmdbGenre}
                onCandidateSelectionChange={handleTmdbCandidateSelectionChange}
                onBackdropSelectionChange={setTmdbSelectedBackdropUrl}
                onUnmappedGenrePress={setTmdbGenrePickerTmdbGenre}
                onManualGenreSelection={handleTmdbManualGenreSelection}
                onApplySelected={handleTmdbApplySelected}
                onNoMatch={resetTmdbRefresh}
              />
            ) : (
              <div
                data-testid="tmdb-refresh-empty"
                className="rounded-[8px] border border-default-200 p-3 text-sm text-default-500"
              >
                Select a TMDB result to review field updates.
              </div>
            )}
          </div>
        )}
      </div>

      <UpsertVideoDataForm
        values={values}
        onChange={onChange}
        readOnly={readOnly}
        readOnlyFields={readOnlyFields}
        inputVariant="faded"
        mediaTypeOptions={availableMediaTypes}
        genreOptions={availableGenres}
        ownerOptions={availableOwners}
        diskIdSuggestion={diskIdSuggestion}
        isDiskIdSuggestionLoading={loadingDiskIdSuggestion}
      />
    </div>
  );
}

export default UpsertVideoForm;
