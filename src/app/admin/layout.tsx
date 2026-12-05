import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getStaff } from "@/auth";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { AdminNav } from "@/components/admin/admin-nav";
import { LiveAlerts } from "@/components/admin/live-alerts";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin" }, robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // Middleware already guards /admin; this is a second check at the data layer.
  // getStaff() also rejects deleted accounts and sessions older than the last password change.
  const me = await getStaff();
  if (!me) redirect("/login");

  const [settings, orders, bookings] = await Promise.all([
    getSettings(),
    prisma.order.count({ where: { status: "PENDING" } }),
    prisma.booking.count({ where: { status: "PENDING" } }),
  ]);

  return (
    <div className="min-h-dvh bg-cream-deep/40">
      <AdminNav brandName={settings.brandName} pending={{ orders, bookings }} isOwner={me.role === "ADMIN"} />
      <LiveAlerts />
      <div className="lg:pl-60">
        <main className="mx-auto max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-16 lg:pt-10">{children}</main>
      </div>
    </div>
  );
}
