import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { BOOKING_STATUSES, type BookingStatusValue } from "@/lib/constants";
import { BookingCard } from "@/components/admin/order-card";
import { PageHeader } from "@/components/admin/page-header";
import { StatusTabs } from "@/components/admin/status-tabs";

export const metadata: Metadata = { title: "Bookings" };

const SHORT: Record<BookingStatusValue, string> = {
  PENDING: "Pending",
  CONFIRMED: "Confirmed",
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

export default async function BookingsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const current = BOOKING_STATUSES.find((s) => s === status) ?? "ALL";

  const [settings, bookings, counts] = await Promise.all([
    getSettings(),
    prisma.booking.findMany({
      where: current !== "ALL" ? { status: current } : {},
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.booking.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);

  const countFor = (s: string) => counts.find((c) => c.status === s)?._count._all ?? 0;
  const total = counts.reduce((n, c) => n + c._count._all, 0);
  const brand = { brandName: settings.brandName, countryCode: settings.countryCode };

  return (
    <>
      <PageHeader
        title="Bookings"
        description="Training sign-ups and catering requests. Agree the details on WhatsApp, record the deposit, then update the status."
      />
      <StatusTabs
        basePath="/admin/bookings"
        current={current}
        tabs={[{ value: "ALL", label: "All", count: total }, ...BOOKING_STATUSES.map((s) => ({ value: s, label: SHORT[s], count: countFor(s) }))]}
      />
      {bookings.length === 0 ? (
        <p className="rounded-xl border border-dashed border-charcoal/20 bg-card py-16 text-center text-sm text-muted-foreground">
          No bookings here yet.
        </p>
      ) : (
        <div className="space-y-3">
          {bookings.map((booking) => (
            <BookingCard key={booking.id} booking={booking} brand={brand} />
          ))}
        </div>
      )}
    </>
  );
}
