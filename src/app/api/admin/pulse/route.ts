import { NextResponse } from "next/server";
import { getStaff } from "@/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Polled by the admin every 30 seconds to spot new orders and bookings. */
export async function GET() {
  if (!(await getStaff())) return NextResponse.json({ error: "Not authorised" }, { status: 401 });

  const [order, booking, orders, bookings] = await Promise.all([
    prisma.order.findFirst({ orderBy: { createdAt: "desc" }, select: { reference: true, customerName: true, createdAt: true } }),
    prisma.booking.findFirst({ orderBy: { createdAt: "desc" }, select: { reference: true, customerName: true, createdAt: true } }),
    prisma.order.count({ where: { status: "PENDING" } }),
    prisma.booking.count({ where: { status: "PENDING" } }),
  ]);

  const candidates = [
    order && { kind: "order" as const, ...order },
    booking && { kind: "booking" as const, ...booking },
  ].filter((x): x is NonNullable<typeof x> => Boolean(x));
  const latest = candidates.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0] ?? null;

  return NextResponse.json(
    {
      pending: { orders, bookings },
      latest: latest && {
        kind: latest.kind,
        reference: latest.reference,
        customerName: latest.customerName,
        at: latest.createdAt.toISOString(),
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
