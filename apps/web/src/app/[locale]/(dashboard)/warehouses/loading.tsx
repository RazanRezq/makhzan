import { getTranslations } from "next-intl/server";
import { Skeleton } from "@/components/ui/skeleton";

export default async function WarehousesLoading() {
  const t = await getTranslations("Warehouses");
  return (
    <div role="status" aria-label={t("loading")} className="space-y-4">
      <Skeleton className="h-10 w-56" />
      <Skeleton className="h-28 w-full" />
      {Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-14 w-full" />)}
    </div>
  );
}
