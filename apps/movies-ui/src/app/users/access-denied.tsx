"use client";

import { useTranslation } from "react-i18next";

export function UserManagementAccessDenied() {
  const { t } = useTranslation();
  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-semibold">{t("user_management.title")}</h1>
      <p className="mt-2 text-sm text-muted">{t("user_management.access_denied")}</p>
    </main>
  );
}
