"use client";

import { useId, useState, useTransition } from "react";
import type { FormEvent } from "react";
import { Archive, Pencil, Plus, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useRouter } from "@/i18n/navigation";
import type { WarehouseErrorCode, WarehouseItem } from "@/lib/warehouses/types";
import { warehouseFieldsSchema, WAREHOUSE_CODE_LENGTH, WAREHOUSE_NAME_LENGTH } from "@/lib/warehouses/validation";
import { archiveWarehouseAction, createWarehouseAction, reactivateWarehouseAction, updateWarehouseAction } from "../actions";

export const warehouseInputClass =
  "min-h-11 w-full min-w-0 rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

type Mode = "create" | "edit" | "lifecycle";
type Fields = "code" | "name";
type Props = {
  contextVersion: number;
  onSuccess: (operation: "create" | "edit" | "archive" | "reactivate") => void;
} & ({ mode: "create"; warehouse?: never } | { mode: Exclude<Mode, "create">; warehouse: WarehouseItem });

export function WarehouseDialog({ mode, warehouse, contextVersion, onSuccess }: Props) {
  const t = useTranslations("Warehouses");
  const router = useRouter();
  const labelId = useId();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<WarehouseErrorCode>();
  const [invalid, setInvalid] = useState<Partial<Record<Fields, boolean>>>({});
  const operation = mode === "lifecycle" ? (warehouse.status === "ACTIVE" ? "archive" : "reactivate") : mode;
  const Icon = { create: Plus, edit: Pencil, archive: Archive, reactivate: RotateCcw }[operation];

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const fields = warehouseFieldsSchema.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    setError(undefined);
    if (mode !== "lifecycle" && !fields.success) {
      setInvalid({
        code: fields.error.issues.some((issue) => issue.path[0] === "code"),
        name: fields.error.issues.some((issue) => issue.path[0] === "name"),
      });
      return;
    }
    setInvalid({});
    startTransition(async () => {
      try {
        const actionContext = { expectedVersion: contextVersion };
        const result = mode === "lifecycle"
          ? await (operation === "archive" ? archiveWarehouseAction : reactivateWarehouseAction)({ ...actionContext, id: warehouse.id })
          : fields.success
            ? await (mode === "create"
              ? createWarehouseAction({ ...fields.data, ...actionContext })
              : updateWarehouseAction({ ...fields.data, ...actionContext, id: warehouse.id }))
            : { ok: false as const, code: "INVALID_INPUT" as const };
        if (!result.ok) {
          setError(result.code);
          return;
        }
        setOpen(false);
        onSuccess(operation);
      } catch {
        setError("UNAVAILABLE");
      }
    });
  }

  return (
    <Sheet open={open} onOpenChange={(value) => {
      if (!pending) {
        setOpen(value);
        setError(undefined);
        setInvalid({});
      }
    }}>
      <SheetTrigger asChild>
        <Button type="button" variant={warehouse ? "ghost" : "default"}
          size={warehouse ? "icon" : "default"}
          aria-label={warehouse ? t(`labels.${operation === "create" ? "edit" : operation}`, { name: warehouse.name }) : undefined}>
          <Icon aria-hidden="true" />
          {!warehouse && t("add")}
        </Button>
      </SheetTrigger>
      <SheetContent closeLabel={t("close")} className="w-96"
        onEscapeKeyDown={(event) => { if (pending) event.preventDefault(); }}
        onPointerDownOutside={(event) => { if (pending) event.preventDefault(); }}>
        <SheetTitle className="mt-12 text-lg font-semibold">{t(`titles.${operation}`)}</SheetTitle>
        <SheetDescription className="mt-2 mb-6 text-sm text-muted-foreground">
          {mode === "lifecycle"
            ? t(operation === "archive" ? "archiveDescription" : "reactivateDescription", { name: warehouse.name })
            : t("formDescription")}
        </SheetDescription>
        <form onSubmit={submit} noValidate aria-busy={pending} className="space-y-4">
          {mode !== "lifecycle" && (["code", "name"] as const).map((field) => (
            <div key={field} className="space-y-2">
              <label htmlFor={`${labelId}-${field}`} className="block text-sm font-medium">{t(field)}</label>
              <input id={`${labelId}-${field}`} name={field} required disabled={pending}
                maxLength={field === "code" ? WAREHOUSE_CODE_LENGTH : WAREHOUSE_NAME_LENGTH}
                defaultValue={warehouse?.[field]} autoComplete="off"
                className={`${warehouseInputClass}${field === "code" ? " text-ltr" : ""}`}
                aria-invalid={invalid[field] || undefined}
                aria-describedby={invalid[field] ? `${labelId}-${field}-error` : undefined}
                onChange={() => setInvalid((current) => ({ ...current, [field]: false }))} />
              {invalid[field] && <p id={`${labelId}-${field}-error`} role="alert" className="text-sm text-destructive">{t(`validation.${field}`)}</p>}
            </div>
          ))}
          {error && <p role="alert" className="text-sm text-destructive">{t(`errors.${error}`)}</p>}
          {error === "STALE_CONTEXT" && (
            <Button type="button" variant="outline" disabled={pending} onClick={() => router.refresh()}>{t("refresh")}</Button>
          )}
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? t("saving") : t(`submit.${operation}`)}
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}
