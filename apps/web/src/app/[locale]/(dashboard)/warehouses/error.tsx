"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

export default function WarehousesError({ retry }: { error: unknown; retry: () => void }) {
  const t = useTranslations("Warehouses");
  return (
    <div role="alert" className="space-y-4 rounded-xl border bg-card p-6">
      <h1 className="text-xl font-semibold">{t("loadError")}</h1>
      <Button type="button" onClick={retry}>{t("retry")}</Button>
    </div>
  );
}
