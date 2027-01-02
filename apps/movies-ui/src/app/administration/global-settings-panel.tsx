"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { isPlexIndexRefreshMinutes, MAX_PLEX_INDEX_REFRESH_MINUTES } from "@nx-movies-db/shared-types";
import { getPlexIndexStatus, getPlexRefreshSetting, refreshPlexIndex, updatePlexRefreshSetting } from "../services/actions/globalSettings";

export function GlobalSettingsPanel() {
  const { t } = useTranslation();
  const [savedMinutes, setSavedMinutes] = useState<number>();
  const [value, setValue] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshStatus, setRefreshStatus] = useState<{
    state: "idle" | "refreshing" | "unavailable";
    lastRefreshAt?: number;
    lastRefreshDurationMs?: number;
    nextRefreshAt?: number;
  }>();
  const [message, setMessage] = useState<"load_error" | "save_error" | "saved" | "refresh_error">();

  useEffect(() => {
    let active = true;
    const loadStatus = () => {
      void getPlexIndexStatus().then((result) => {
        if (active && result.ok) setRefreshStatus(result);
      }).catch(() => undefined);
    };
    loadStatus();
    const statusInterval = window.setInterval(loadStatus, 5_000);
    void getPlexRefreshSetting().then((result) => {
      if (!active) return;
      if (!result.ok) {
        setMessage("load_error");
        return;
      }
      setSavedMinutes(result.minutes);
      setValue(String(result.minutes));
    }).catch(() => {
      if (active) setMessage("load_error");
    });
    return () => {
      active = false;
      window.clearInterval(statusInterval);
    };
  }, []);

  const minutes = Number(value);
  const canSave = savedMinutes !== undefined && minutes !== savedMinutes && isPlexIndexRefreshMinutes(minutes);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSave || isSaving) return;
    setIsSaving(true);
    setMessage(undefined);
    try {
      const result = await updatePlexRefreshSetting(minutes);
      if (!result.ok) {
        setMessage("save_error");
        return;
      }
      setSavedMinutes(result.minutes);
      setValue(String(result.minutes));
      setMessage("saved");
    } catch {
      setMessage("save_error");
    } finally {
      setIsSaving(false);
    }
  }

  async function refreshNow() {
    if (isRefreshing || isSaving || refreshStatus?.state === "refreshing") return;
    setIsRefreshing(true);
    setRefreshStatus((current) => ({ ...current, state: "refreshing" }));
    try {
      const result = await refreshPlexIndex();
      if (!result.ok && result.error !== "busy") {
        setMessage("refresh_error");
      }
      const status = await getPlexIndexStatus();
      if (status.ok) setRefreshStatus(status);
    } catch {
      setMessage("refresh_error");
    } finally {
      setIsRefreshing(false);
    }
  }

  return (
    <section className="flex w-full min-w-0 flex-col gap-6">
      <h1 className="text-2xl font-semibold">{t("administration.global_settings")}</h1>
      <div
        className="flex flex-col items-start gap-3 rounded-xl border border-border bg-surface p-4"
        data-testid="global-settings-plex"
      >
        <form className="flex flex-col items-start gap-3" onSubmit={save}>
          <label className="flex flex-col gap-1 text-sm">
            {t("global_settings.plex_refresh_minutes")}
            <input
              className="min-h-10 w-32 rounded-lg border border-border bg-background px-3"
              type="number"
              min={1}
              max={MAX_PLEX_INDEX_REFRESH_MINUTES}
              step={1}
              required
              aria-describedby="plex-refresh-description"
              disabled={savedMinutes === undefined || isSaving}
              value={value}
              onChange={(event) => {
                setValue(event.target.value);
                setMessage(undefined);
              }}
            />
          </label>
          <p id="plex-refresh-description" className="text-sm text-muted">
            {t("global_settings.plex_refresh_description", { max: MAX_PLEX_INDEX_REFRESH_MINUTES })}
          </p>
          <button
            className="min-h-10 rounded-lg bg-accent px-4 text-accent-foreground disabled:opacity-50"
            disabled={!canSave || isSaving}
            type="submit"
          >
            {t(isSaving ? "global_settings.saving" : "global_settings.save")}
          </button>
        </form>
        <button
          className="min-h-10 rounded-lg border border-border px-4 disabled:opacity-50"
          disabled={savedMinutes === undefined || isSaving || isRefreshing || refreshStatus?.state === "refreshing"}
          onClick={refreshNow}
          type="button"
          data-testid="global-settings-plex-refresh"
        >
          {t(isRefreshing || refreshStatus?.state === "refreshing" ? "global_settings.refreshing" : "global_settings.refresh_now")}
        </button>
        <dl className="grid gap-1 text-sm" data-testid="global-settings-plex-status">
          <div>
            <dt className="inline font-medium">{t("global_settings.refresh_state")}: </dt>
            <dd className="inline" data-testid="global-settings-refresh-state">
              {t(`global_settings.refresh_state_${refreshStatus?.state ?? "loading"}`)}
            </dd>
          </div>
          <div>
            <dt className="inline font-medium">{t("global_settings.last_refresh")}: </dt>
            <dd className="inline" data-testid="global-settings-last-refresh">
              {refreshStatus?.lastRefreshAt ? new Date(refreshStatus.lastRefreshAt).toLocaleString() : t("global_settings.never")}
              {refreshStatus?.lastRefreshDurationMs !== undefined
                && ` (${(refreshStatus.lastRefreshDurationMs / 1000).toFixed(1)} ${t("global_settings.seconds")})`}
            </dd>
          </div>
          <div>
            <dt className="inline font-medium">{t("global_settings.next_refresh")}: </dt>
            <dd className="inline" data-testid="global-settings-next-refresh">
              {refreshStatus?.nextRefreshAt ? new Date(refreshStatus.nextRefreshAt).toLocaleString() : t("global_settings.not_scheduled")}
            </dd>
          </div>
        </dl>
        {savedMinutes === undefined && !message && <p role="status">{t("common.loading")}</p>}
        {message && (
          <p
            role={message === "saved" ? "status" : "alert"}
            data-testid="global-settings-message"
            data-state={message}
          >
            {t(`global_settings.${message}`)}
          </p>
        )}
      </div>
    </section>
  );
}
