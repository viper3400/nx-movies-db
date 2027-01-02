"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { isPlexIndexRefreshMinutes, MAX_PLEX_INDEX_REFRESH_MINUTES } from "@nx-movies-db/shared-types";
import { getPlexRefreshSetting, updatePlexRefreshSetting } from "../services/actions/globalSettings";

export function GlobalSettingsPanel() {
  const { t } = useTranslation();
  const [savedMinutes, setSavedMinutes] = useState<number>();
  const [value, setValue] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<"load_error" | "save_error" | "saved">();

  useEffect(() => {
    let active = true;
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
    return () => { active = false; };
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

  return (
    <section className="flex w-full min-w-0 flex-col gap-6">
      <h1 className="text-2xl font-semibold">{t("administration.global_settings")}</h1>
      <form
        className="flex flex-col items-start gap-3 rounded-xl border border-border bg-surface p-4"
        onSubmit={save}
        data-testid="global-settings-plex"
      >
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
        {savedMinutes === undefined && !message && <p role="status">{t("common.loading")}</p>}
        {message && (
          <p role={message === "saved" ? "status" : "alert"}>{t(`global_settings.${message}`)}</p>
        )}
      </form>
    </section>
  );
}
