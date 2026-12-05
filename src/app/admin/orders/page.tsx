import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { ORDER_STATUSES, type OrderStatusValue } from "@/lib/constants";
import { OrderCard } from "@/components/admin/order-card";
import { PageHeader } from "@/components/admin/page-header";
import { StatusTabs } from "@/components/admin/status-tabs";

export const metadata: Metadata = { title: "Orders" };

const SHORT: Record<OrderStatusValue, string> = {
  PENDING: "Pending",
  CONFIRMED: "Confirmed",
  PREPARING: "Preparing",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const { status, q } = await searchParams;
  const current = ORDER_STATUSES.find((s) => s === status) ?? "ALL";
  const search = q?.trim().slice(0, 60) ?? "";

  const [settings, orders, counts] = await Promise.all([
    getSettings(),
    prisma.order.findMany({
      where: {
        ...(current !== "ALL" ? { status: current } : {}),
        ...(search
          ? {
              OR: [
                { reference: { contains: search, mode: "insensitive" } },
                { customerName: { contains: search, mode: "insensitive" } },
                { phone: { contains: search } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: { items: true },
    }),
    prisma.order.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);

  const countFor = (s: string) => counts.find((c) => c.status === s)?._count._all ?? 0;
  const total = counts.reduce((n, c) => n + c._count._all, 0);
  const brand = { brandName: settings.brandName, countryCode: settings.countryCode };

  return (
    <>
      <PageHeader
        title="Orders"
        description="Move each order along as you confirm payment, cook and deliver. Tap “Message customer” to open their WhatsApp chat."
      />

      <form className="mb-4" action="/admin/orders">
        {current !== "ALL" && <input type="hidden" name="status" value={current} />}
        <input
          type="search"
          name="q"
          defaultValue={search}
          placeholder="Search by order number, name or phone…"
          aria-label="Search orders"
          className="field max-w-md rounded-full"
        />
      </form>

      <StatusTabs
        basePath="/admin/orders"
        current={current}
        tabs={[{ value: "ALL", label: "All", count: total }, ...ORDER_STATUSES.map((s) => ({ value: s, label: SHORT[s], count: countFor(s) }))]}
      />

      {orders.length === 0 ? (
        <p className="rounded-xl border border-dashed border-charcoal/20 bg-card py-16 text-center text-sm text-muted-foreground">
          {search ? "No orders match that search." : "No orders here yet."}
        </p>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <OrderCard key={order.id} order={order} brand={brand} />
          ))}
          {orders.length === 100 && <p className="pt-2 text-center text-xs text-muted-foreground">Showing the latest 100. Use search to find older orders.</p>}
        </div>
      )}
    </>
  );
}
