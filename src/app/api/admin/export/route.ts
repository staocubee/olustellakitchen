import { NextResponse } from "next/server";
import { getStaff } from "@/auth";
import { prisma } from "@/lib/db";
import { BOOKING_STATUS_LABELS, ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS } from "@/lib/constants";
import { isEarned, lagosStamp, resolveRange } from "@/lib/reports";

export const dynamic = "force-dynamic";

type Cell = string | number | null | undefined;

/**
 * Quotes a cell for CSV. Text starting with = + - @ would be run as a formula by
 * Excel/Sheets, and customers type this text, so it is neutralised with a
 * leading apostrophe. Real numbers are passed through untouched.
 */
function cell(value: Cell) {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return String(value);
  let text = value.replace(/\r\n?/g, "\n");
  if (/^[=+\-@\t]/.test(text)) text = `'${text}`;
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const major = (minor: number | null | undefined) => (minor === null || minor === undefined ? "" : Number((minor / 100).toFixed(2)));
const label = (map: Record<string, string>, key: string) => map[key] ?? key;

export async function GET(req: Request) {
  const me = await getStaff();
  if (me?.role !== "ADMIN") return NextResponse.json({ error: "Not authorised" }, { status: 403 });

  const url = new URL(req.url);
  const type = url.searchParams.get("type");
  const range = resolveRange({
    range: url.searchParams.get("range") ?? undefined,
    from: url.searchParams.get("from") ?? undefined,
    to: url.searchParams.get("to") ?? undefined,
  });
  const where = { createdAt: range.createdAt };

  let header: string[];
  let rows: Cell[][];

  if (type === "orders") {
    const orders = await prisma.order.findMany({ where, orderBy: { createdAt: "asc" }, include: { items: true } });
    header = [
      "Reference", "Placed (Lagos time)", "Status", "Counts as revenue", "Customer", "Phone", "Email", "Delivery or pickup", "Area", "Address",
      "Wanted date", "Wanted time", "Items", "Currency", "Subtotal", "Delivery fee", "Delivery fee to confirm", "Total", "Payment method", "Payment", "Payment reference", "Notes",
    ];
    rows = orders.map((o) => [
      o.reference, lagosStamp(o.createdAt), label(ORDER_STATUS_LABELS, o.status), isEarned(o) ? "Yes" : "No", o.customerName, o.phone, o.email,
      o.fulfilment === "PICKUP" ? "Pickup" : "Delivery", o.zoneName, o.address, o.deliveryDate, o.deliveryTime,
      o.items.map((i) => `${i.quantity} x ${i.name} (${i.variantName})`).join("; "),
      o.currency, major(o.subtotal), major(o.deliveryFee), o.deliveryNote, major(o.total), label(PAYMENT_METHOD_LABELS, o.paymentMethod),
      o.paymentStatus === "PAID" ? "Paid" : "Unpaid", o.paymentRef, o.notes,
    ]);
  } else if (type === "items") {
    const items = await prisma.orderItem.findMany({
      where: { order: where },
      orderBy: [{ order: { createdAt: "asc" } }, { id: "asc" }],
      include: { order: { select: { reference: true, createdAt: true, status: true, customerName: true, currency: true } } },
    });
    header = ["Order", "Placed (Lagos time)", "Order status", "Customer", "Dish", "Size", "Extras", "Quantity", "Currency", "Unit price", "Line total", "Note"];
    rows = items.map((i) => {
      const addOns = Array.isArray(i.addOns) ? (i.addOns as { name?: unknown }[]).map((a) => String(a?.name ?? "")).filter(Boolean).join("; ") : "";
      return [
        i.order.reference, lagosStamp(i.order.createdAt), label(ORDER_STATUS_LABELS, i.order.status), i.order.customerName, i.name, i.variantName,
        addOns, i.quantity, i.order.currency, major(i.unitPrice), major(i.lineTotal), i.note,
      ];
    });
  } else if (type === "bookings") {
    const bookings = await prisma.booking.findMany({ where, orderBy: { createdAt: "asc" } });
    header = [
      "Reference", "Received (Lagos time)", "Type", "Status", "Customer", "Phone", "Email", "Package", "Service", "Event type", "Event date",
      "Guests", "Location", "Cuisine", "Currency", "Budget", "Deposit", "Deposit paid", "Message",
    ];
    rows = bookings.map((b) => [
      b.reference, lagosStamp(b.createdAt), b.type === "TRAINING" ? "Training" : "Catering", label(BOOKING_STATUS_LABELS, b.status), b.customerName,
      b.phone, b.email, b.packageTitle, b.serviceKind, b.eventType, b.eventDate ? b.eventDate.toISOString().slice(0, 10) : "", b.guestCount,
      b.location, b.cuisine, b.currency, major(b.budget), major(b.depositAmount), b.depositPaid ? "Yes" : "No", b.message,
    ]);
  } else {
    return NextResponse.json({ error: "Unknown export type" }, { status: 400 });
  }

  // The BOM makes Excel read the file as UTF-8, so names and ₦ signs survive.
  const csv = "﻿" + [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
  const span = range.fromDay ? `${range.fromDay}_to_${range.toDay}` : `up-to-${range.toDay}`;

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="olustella-${type}-${span}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
