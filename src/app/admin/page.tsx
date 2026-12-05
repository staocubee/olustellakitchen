import Link from "next/link";
import { ArrowRight, CalendarCheck, ReceiptText, TrendingUp, Wallet } from "lucide-react";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { formatMoney } from "@/lib/money";
import { setDishInStock } from "@/actions/admin";
import { ActionSwitch } from "@/components/admin/controls";
import { BookingCard, OrderCard } from "@/components/admin/order-card";
import { PageHeader, Panel } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";

/** Midnight today and the 1st of this month, in Lagos time (UTC+1, no DST). */
function lagosBoundaries() {
  const OFFSET = 60 * 60 * 1000;
  const local = new Date(Date.now() + OFFSET);
  const startOfDay = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - OFFSET);
  const startOfMonth = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) - OFFSET);
  return { startOfDay, startOfMonth };
}

// Revenue counts orders the vendor has confirmed (or that were paid online).
const EARNED = {
  status: { not: "CANCELLED" as const },
  OR: [{ paymentStatus: "PAID" as const }, { status: { in: ["CONFIRMED" as const, "PREPARING" as const, "COMPLETED" as const] } }],
};

export default async function AdminDashboard() {
  const { startOfDay, startOfMonth } = lagosBoundaries();
  const settings = await getSettings();

  const [totalOrders, ordersToday, pendingOrders, pendingBookings, revenueAll, revenueMonth, recentOrders, recentBookings, dishes] =
    await Promise.all([
      prisma.order.count(),
      prisma.order.count({ where: { createdAt: { gte: startOfDay } } }),
      prisma.order.count({ where: { status: "PENDING" } }),
      prisma.booking.count({ where: { status: "PENDING" } }),
      prisma.order.aggregate({ where: EARNED, _sum: { total: true } }),
      prisma.order.aggregate({ where: { ...EARNED, createdAt: { gte: startOfMonth } }, _sum: { total: true } }),
      prisma.order.findMany({ orderBy: { createdAt: "desc" }, take: 5, include: { items: true } }),
      prisma.booking.findMany({ where: { status: "PENDING" }, orderBy: { createdAt: "desc" }, take: 3 }),
      prisma.dish.findMany({
        where: { active: true },
        orderBy: [{ category: { sortOrder: "asc" } }, { sortOrder: "asc" }, { name: "asc" }],
        select: { id: true, name: true, status: true, category: { select: { name: true } } },
      }),
    ]);

  const money = (v: number | null) => formatMoney(v ?? 0, settings.currency);
  const brand = { brandName: settings.brandName, countryCode: settings.countryCode };

  const stats = [
    { label: "Orders today", value: String(ordersToday), sub: `${totalOrders} all time`, icon: ReceiptText, href: "/admin/orders" },
    { label: "Awaiting confirmation", value: String(pendingOrders), sub: "orders pending", icon: TrendingUp, href: "/admin/orders?status=PENDING", alert: pendingOrders > 0 },
    { label: "Pending bookings", value: String(pendingBookings), sub: "training & catering", icon: CalendarCheck, href: "/admin/bookings?status=PENDING", alert: pendingBookings > 0 },
    { label: "Revenue this month", value: money(revenueMonth._sum.total), sub: `${money(revenueAll._sum.total)} all time`, icon: Wallet, href: "/admin/orders" },
  ];

  return (
    <>
      <PageHeader title="Overview" description="Today at a glance. Tap a card to see the details." />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <Link
            key={s.label}
            href={s.href}
            className={`rounded-xl border p-4 shadow-soft transition hover:shadow-lift ${s.alert ? "border-saffron bg-saffron-soft/50" : "border-charcoal/10 bg-card"}`}
          >
            <s.icon className="h-5 w-5 text-terracotta" />
            <p className="mt-3 break-words font-serif text-2xl font-medium tabular-nums sm:text-3xl">{s.value}</p>
            <p className="mt-1 text-sm font-semibold">{s.label}</p>
            <p className="text-xs text-muted-foreground">{s.sub}</p>
          </Link>
        ))}
      </div>

      <div className="mt-8 grid gap-8 xl:grid-cols-[1fr_340px]">
        <div className="space-y-8">
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-2xl font-medium">Recent orders</h2>
              <Button asChild variant="ghost" size="sm">
                <Link href="/admin/orders">All orders <ArrowRight /></Link>
              </Button>
            </div>
            {recentOrders.length === 0 ? (
              <p className="rounded-xl border border-dashed border-charcoal/20 bg-card py-12 text-center text-sm text-muted-foreground">
                No orders yet. They&apos;ll appear here the moment a customer checks out.
              </p>
            ) : (
              <div className="space-y-3">
                {recentOrders.map((order) => (
                  <OrderCard key={order.id} order={order} brand={brand} />
                ))}
              </div>
            )}
          </section>

          {recentBookings.length > 0 && (
            <section>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-2xl font-medium">Bookings awaiting a reply</h2>
                <Button asChild variant="ghost" size="sm">
                  <Link href="/admin/bookings">All bookings <ArrowRight /></Link>
                </Button>
              </div>
              <div className="space-y-3">
                {recentBookings.map((booking) => (
                  <BookingCard key={booking.id} booking={booking} brand={brand} />
                ))}
              </div>
            </section>
          )}
        </div>

        <Panel title="Quick stock" description="Flip a dish to sold out the moment it finishes." className="self-start">
          {dishes.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No dishes yet. <Link href="/admin/dishes/new" className="font-semibold text-terracotta underline-offset-4 hover:underline">Add your first dish</Link>.
            </p>
          ) : (
            <ul className="divide-y divide-charcoal/10">
              {dishes.map((dish) => (
                <li key={dish.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{dish.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {dish.category.name}
                      {dish.status === "PREORDER" ? " · Pre-order" : ""}
                    </p>
                  </div>
                  <ActionSwitch
                    key={dish.status}
                    label={`${dish.name} in stock`}
                    checked={dish.status !== "SOLD_OUT"}
                    action={setDishInStock.bind(null, dish.id)}
                  />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
