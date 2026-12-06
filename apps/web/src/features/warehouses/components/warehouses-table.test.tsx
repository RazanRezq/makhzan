// @vitest-environment jsdom

import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, expect, it, vi } from "vitest";
import { DirectionProvider } from "@/components/ui/direction";
import type { WarehouseListing } from "@/lib/warehouses/types";
import { warehouseQuerySchema } from "@/lib/warehouses/validation";
import english from "../../../../messages/en.json";
import arabic from "../../../../messages/ar.json";
import { WarehousesTable } from "./warehouses-table";

const mocks = vi.hoisted(() => ({
  router: { push: vi.fn(), refresh: vi.fn() },
  create: vi.fn(), update: vi.fn(), archive: vi.fn(), reactivate: vi.fn(),
}));
vi.mock("@/i18n/navigation", () => ({ useRouter: () => mocks.router }));
vi.mock("../actions", () => ({
  createWarehouseAction: mocks.create, updateWarehouseAction: mocks.update,
  archiveWarehouseAction: mocks.archive, reactivateWarehouseAction: mocks.reactivate,
}));
afterEach(() => { cleanup(); vi.resetAllMocks(); });

const warehouse = {
  id: "8ad9ae84-1d42-4b9a-bfb0-e376ed4cf253",
  name: "Main Depot",
  code: "WH-1",
  status: "ACTIVE",
  createdAt: "2026-10-29T12:30:00.000Z",
  updatedAt: "2026-10-29T12:30:00.000Z",
} as const;

function show(change: Partial<WarehouseListing> = {}, locale: "en" | "ar" = "en") {
  const direction = locale === "ar" ? "rtl" : "ltr";
  return render(
    <NextIntlClientProvider locale={locale} messages={locale === "en" ? english : arabic}>
      <DirectionProvider dir={direction}>
        <div dir={direction}>
          <WarehousesTable listing={{
            items: [warehouse], query: warehouseQuerySchema.parse({}), total: 26,
            pageCount: 2, contextVersion: 7, canWrite: true, ...change,
          }} />
        </div>
      </DirectionProvider>
    </NextIntlClientProvider>,
  );
}

it.each(["en", "ar"] as const)("localizes the table and mobile cards, without write controls for a reader (%s)", (locale) => {
  show({ canWrite: false }, locale);
  const t = (locale === "en" ? english : arabic).Warehouses;
  const table = screen.getByRole("table", { name: t.title });
  const cards = screen.getByRole("list", { name: t.title });
  expect(table.closest("[dir]")?.getAttribute("dir")).toBe(locale === "ar" ? "rtl" : "ltr");
  expect(within(table).getByText(t.statuses.ACTIVE)).toBeTruthy();
  expect(within(cards).getByText(warehouse.code).classList.contains("text-ltr")).toBe(true);
  expect(screen.queryByRole("button", { name: t.add })).toBeNull();
  expect(within(table).queryByRole("button")).toBeNull();
  expect(within(cards).queryByRole("button")).toBeNull();
});

it("submits filtering and sorting to the server, and preserves query state while paging", async () => {
  const user = userEvent.setup();
  show();
  await user.type(screen.getByRole("searchbox"), " Main ");
  expect(mocks.router.push).not.toHaveBeenCalled();
  await user.selectOptions(screen.getByLabelText("Status"), "INACTIVE");
  await user.selectOptions(screen.getByLabelText("Sort by"), "code:desc");
  await user.selectOptions(screen.getByLabelText("Rows per page"), "10");
  await user.click(screen.getByRole("button", { name: "Apply filters" }));
  const url = new URL(String(mocks.router.push.mock.lastCall?.[0]), "http://localhost");
  expect(url.pathname).toBe("/warehouses");
  expect(Object.fromEntries(url.searchParams)).toEqual({
    search: "Main", status: "INACTIVE", sort: "code", direction: "desc", page: "1", pageSize: "10",
  });
  expect(within(screen.getByRole("table")).getByText(warehouse.code)).toBeTruthy();
  cleanup();
  show({ query: warehouseQuerySchema.parse(Object.fromEntries(url.searchParams)) });
  await user.click(screen.getByRole("button", { name: "Next page" }));
  const next = new URL(String(mocks.router.push.mock.lastCall?.[0]), "http://localhost");
  expect(next.searchParams.get("page")).toBe("2");
  expect(next.searchParams.get("search")).toBe("Main");
  expect(next.searchParams.get("status")).toBe("INACTIVE");
});

it("validates the add dialog and sends normalized values and the current version", async () => {
  mocks.create.mockResolvedValue({ ok: true });
  const user = userEvent.setup();
  show({ items: [], total: 0, pageCount: 1 });
  expect(screen.getByText("No warehouses yet")).toBeTruthy();
  const add = screen.getByRole("button", { name: "Add warehouse" });
  add.focus();
  await user.keyboard("{Enter}");
  const dialog = screen.getByRole("dialog", { name: "Add warehouse" });
  const submit = within(dialog).getByRole("button", { name: "Create warehouse" });
  await user.click(submit);
  expect(mocks.create).not.toHaveBeenCalled();
  expect(within(dialog).getByLabelText("Warehouse code").getAttribute("aria-invalid")).toBe("true");
  await user.type(within(dialog).getByLabelText("Warehouse code"), " wh/2 ");
  await user.type(within(dialog).getByLabelText("Warehouse name"), " New Depot ");
  await user.click(submit);
  await waitFor(() => expect(mocks.create).toHaveBeenCalledWith({ code: "WH/2", name: "New Depot", expectedVersion: 7 }));
  expect(await screen.findByText("Warehouse created.")).toBeTruthy();
  await waitFor(() => expect(document.activeElement).toBe(add));
});

it("edits by UUID and offers recovery after a stale-context response", async () => {
  mocks.update.mockResolvedValue({ ok: false, code: "STALE_CONTEXT" });
  const user = userEvent.setup();
  show();
  await user.click(within(screen.getByRole("list", { name: "Warehouses" })).getByRole("button", { name: "Edit Main Depot" }));
  const dialog = screen.getByRole("dialog");
  const name = within(dialog).getByLabelText("Warehouse name");
  await user.clear(name);
  await user.type(name, "New name");
  await user.click(within(dialog).getByRole("button", { name: "Save changes" }));
  await waitFor(() => expect(mocks.update).toHaveBeenCalledWith({ id: warehouse.id, expectedVersion: 7, name: "New name", code: warehouse.code }));
  await user.click(await within(dialog).findByRole("button", { name: "Refresh workspace" }));
  expect(mocks.router.refresh).toHaveBeenCalledOnce();
});

it.each(["ACTIVE", "INACTIVE"] as const)("requires confirmation before changing %s status", async (status) => {
  const user = userEvent.setup();
  const [label, confirm, operation, message] = status === "ACTIVE"
    ? ["Archive", "Confirm archive", mocks.archive, "Warehouse archived."] as const
    : ["Reactivate", "Confirm reactivation", mocks.reactivate, "Warehouse reactivated."] as const;
  operation.mockResolvedValue({ ok: true });
  show({ items: [{ ...warehouse, status }] });
  const trigger = within(screen.getByRole("table")).getByRole("button", { name: `${label} Main Depot` });
  await user.click(trigger);
  expect(operation).not.toHaveBeenCalled();
  await user.keyboard("{Escape}");
  await waitFor(() => expect(document.activeElement).toBe(trigger));
  await user.click(trigger);
  await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: confirm }));
  await waitFor(() => expect(operation).toHaveBeenCalledWith({ id: warehouse.id, expectedVersion: 7 }));
  expect(await screen.findByText(message)).toBeTruthy();
});
