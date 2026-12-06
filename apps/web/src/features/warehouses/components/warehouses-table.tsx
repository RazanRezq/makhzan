"use client";

import { useState, useTransition } from "react";
import type { FormEvent } from "react";
import { ChevronLeft, ChevronRight, Warehouse } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { CATALOG_PAGE_SIZES } from "@/lib/database/catalog-validation";
import type { WarehouseItem, WarehouseListing } from "@/lib/warehouses/types";
import { WAREHOUSE_SORTS, WAREHOUSE_STATUS_FILTERS, warehouseQuerySchema } from "@/lib/warehouses/validation";
import type { WarehouseQuery } from "@/lib/warehouses/validation";
import { WarehouseDialog, warehouseInputClass } from "./warehouse-dialog";

type Notice = "create" | "edit" | "archive" | "reactivate";
const sortOptions = WAREHOUSE_SORTS.flatMap((sort) =>
  (["asc", "desc"] as const).map((direction) => `${sort}:${direction}` as const),
);

export function WarehousesTable({ listing }: { listing: WarehouseListing }) {
  const t = useTranslations("Warehouses");
  const locale = useLocale();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [notice, setNotice] = useState<Notice>();
  const [invalidQuery, setInvalidQuery] = useState(false);
  const { query, items, total, pageCount, canWrite, contextVersion } = listing;
  const numbers = new Intl.NumberFormat(locale, { numberingSystem: "latn" });
  const filtered = Boolean(query.search) || query.status !== "ALL";
  const tableFields = ["code", "name", "status"] as const;

  function navigate(next: WarehouseQuery) {
    setInvalidQuery(false);
    setNotice(undefined);
    startTransition(() => {
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(next)) {
        if (value !== "") params.set(key, String(value));
      }
      router.push(`/warehouses?${params}`, { scroll: false });
    });
  }

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const [sort, direction] = String(data.get("order")).split(":");
    const parsed = warehouseQuerySchema.safeParse({
      search: data.get("search"), status: data.get("status"),
      sort, direction, pageSize: data.get("pageSize"),
    });
    if (parsed.success) navigate(parsed.data);
    else setInvalidQuery(true);
  }

  function rowActions(warehouse: WarehouseItem) {
    return (
      <div className="flex flex-wrap gap-1">
        <WarehouseDialog mode="edit" warehouse={warehouse} contextVersion={contextVersion} onSuccess={setNotice} />
        <WarehouseDialog mode="lifecycle" warehouse={warehouse} contextVersion={contextVersion} onSuccess={setNotice} />
      </div>
    );
  }

  return (
    <section aria-label={t("title")} className="min-w-0 space-y-4" aria-busy={pending}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{t("total", { total: numbers.format(total) })}</p>
        {canWrite && <WarehouseDialog mode="create" contextVersion={contextVersion} onSuccess={setNotice} />}
      </div>
      <form key={JSON.stringify(query)} onSubmit={apply} className="grid items-end gap-3 rounded-xl border bg-card p-4 sm:grid-cols-2 2xl:grid-cols-4">
        <label className="block min-w-0 space-y-1 text-sm">
          <span>{t("search")}</span>
          <input type="search" name="search" defaultValue={query.search} maxLength={160} className={warehouseInputClass} />
        </label>
        <label className="block min-w-0 space-y-1 text-sm">
          <span>{t("status")}</span>
          <select name="status" defaultValue={query.status} className={warehouseInputClass}>
            {WAREHOUSE_STATUS_FILTERS.map((status) => <option key={status} value={status}>{t(`statuses.${status}`)}</option>)}
          </select>
        </label>
        <label className="block min-w-0 space-y-1 text-sm">
          <span>{t("sort")}</span>
          <select name="order" defaultValue={`${query.sort}:${query.direction}`} className={warehouseInputClass}>
            {sortOptions.map((sort) => <option key={sort} value={sort}>{t(`sorts.${sort}`)}</option>)}
          </select>
        </label>
        <label className="block min-w-0 space-y-1 text-sm">
          <span>{t("pageSize")}</span>
          <select name="pageSize" defaultValue={query.pageSize} className={warehouseInputClass}>
            {CATALOG_PAGE_SIZES.map((size) => <option key={size} value={size}>{numbers.format(size)}</option>)}
          </select>
        </label>
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <Button type="submit" disabled={pending}>{t("apply")}</Button>
          <Button type="button" variant="outline" disabled={pending} onClick={() => navigate(warehouseQuerySchema.parse({}))}>
            {t("clear")}
          </Button>
        </div>
      </form>
      {invalidQuery && <p role="alert" className="text-sm text-destructive">{t("errors.INVALID_INPUT")}</p>}
      <div role="status" aria-live="polite" className="text-sm text-primary">
        {notice ? t(`success.${notice}`) : null}
      </div>

      {!items.length ? (
        <div className="space-y-3 rounded-xl border bg-card p-6 text-center">
          <Warehouse className="mx-auto size-8 text-muted-foreground" aria-hidden="true" />
          <h2 className="font-semibold">{t(filtered ? "noMatches" : "empty")}</h2>
          <p className="text-sm text-muted-foreground">{t(filtered ? "clearHint" : canWrite ? "emptyWriteHint" : "emptyReadHint")}</p>
        </div>
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded-xl border bg-card md:block">
            <table className="w-full text-start text-sm">
              <caption className="sr-only">{t("title")}</caption>
              <thead className="bg-muted text-muted-foreground">
                <tr>
                  {tableFields.map((field) => (
                    <th key={field} scope="col" className="px-4 py-3 text-start"
                      aria-sort={query.sort === field ? (query.direction === "asc" ? "ascending" : "descending") : undefined}>
                      {t(field)}
                    </th>
                  ))}
                  {canWrite && <th scope="col" className="px-4 py-3 text-start">{t("actions")}</th>}
                </tr>
              </thead>
              <tbody>
                {items.map((warehouse) => (
                  <tr key={warehouse.id} className="border-t">
                    <td className="px-4 py-3"><bdi className="text-ltr break-all font-mono">{warehouse.code}</bdi></td>
                    <th scope="row" className="max-w-72 break-words px-4 py-3 text-start font-medium"><bdi>{warehouse.name}</bdi></th>
                    <td className="px-4 py-3">{t(`statuses.${warehouse.status}`)}</td>
                    {canWrite && <td className="px-4 py-2">{rowActions(warehouse)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="space-y-3 md:hidden" aria-label={t("title")}>
            {items.map((warehouse) => (
              <li key={warehouse.id} className="space-y-2 rounded-xl border bg-card p-4">
                <h2 className="break-words font-semibold"><bdi>{warehouse.name}</bdi></h2>
                <dl className="text-sm">
                  <div className="flex flex-wrap gap-x-2"><dt className="text-muted-foreground">{t("code")}</dt><dd><bdi className="text-ltr break-all font-mono">{warehouse.code}</bdi></dd></div>
                  <div className="flex flex-wrap gap-x-2"><dt className="text-muted-foreground">{t("status")}</dt><dd>{t(`statuses.${warehouse.status}`)}</dd></div>
                </dl>
                {canWrite && rowActions(warehouse)}
              </li>
            ))}
          </ul>
        </>
      )}

      {pageCount > 1 && (
        <nav aria-label={t("pagination")} className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="icon" aria-label={t("previous")}
            disabled={pending || query.page <= 1} onClick={() => navigate({ ...query, page: query.page - 1 })}>
            <ChevronLeft aria-hidden="true" className="rtl:rotate-180" />
          </Button>
          <span className="text-sm">{t("page", { current: numbers.format(query.page), count: numbers.format(pageCount) })}</span>
          <Button type="button" variant="outline" size="icon" aria-label={t("next")}
            disabled={pending || query.page >= pageCount} onClick={() => navigate({ ...query, page: query.page + 1 })}>
            <ChevronRight aria-hidden="true" className="rtl:rotate-180" />
          </Button>
        </nav>
      )}
    </section>
  );
}
