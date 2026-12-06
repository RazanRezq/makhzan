import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { WarehousesTable } from "@/features/warehouses/components/warehouses-table";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { requireTenantPage } from "@/server/tenants/page-access";
import { TenancyError } from "@/server/tenants/security";
import { listWarehouses, WarehouseError } from "@/server/warehouses/warehouse.service";

export const instant = false;

export async function generateMetadata({ params }: PageProps<"/[locale]/warehouses">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "Warehouses" });
  return { title: t("metadata"), description: t("description") };
}

export default async function WarehousesPage({ params, searchParams }: PageProps<"/[locale]/warehouses">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const tenant = await requireTenantPage(locale, "warehouses.read");
  const t = await getTranslations({ locale, namespace: "Warehouses" });
  let listing;
  try {
    listing = await listWarehouses(await headers(), await searchParams, tenant.version);
  } catch (error) {
    const stale = error instanceof TenancyError && error.code === "STALE_CONTEXT";
    if (!stale && !(error instanceof WarehouseError && error.code === "INVALID_INPUT")) throw error;
    const className = "inline-flex min-h-11 items-center underline focus-visible:ring-2 focus-visible:ring-ring";
    return (
      <div role="alert" className="space-y-3 rounded-lg border bg-card p-6">
        <p>{t(stale ? "errors.STALE_CONTEXT" : "errors.INVALID_INPUT")}</p>
        {stale
          ? <a href={`/${locale}/warehouses`} className={className}>{t("refresh")}</a>
          : <Link href="/warehouses" className={className}>{t("clear")}</Link>}
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-8">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t("title")}</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t("description")}</p>
      </div>
      <WarehousesTable key={`${tenant.tenantId}:${listing.contextVersion}`} listing={listing} />
    </div>
  );
}
