import { prisma } from "@/lib/db";

/** Lagos is UTC+1 all year (no daylight saving), so day boundaries are a fixed shift. */
const OFFSET = 60 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export const RANGE_PRESETS = [
  { key: "today", label: "Today" },
  { key: "7d", label: "Last 7 days" },
  { key: "30d", label: "Last 30 days" },
  { key: "month", label: "This month" },
  { key: "last-month", label: "Last month" },
  { key: "year", label: "This year" },
  { key: "all", label: "All time" },
] as const;

export type ReportRange = {
  key: string;
  label: string;
  /** First and last day included, as YYYY-MM-DD in Lagos time. fromDay is null for "all time". */
  fromDay: string | null;
  toDay: string;
  /** Prisma filter for createdAt. */
  createdAt: { gte?: Date; lt: Date };
};

/** The Lagos calendar day an instant falls on. */
export const lagosDay = (d: Date) => new Date(d.getTime() + OFFSET).toISOString().slice(0, 10);
/** "2026-12-05 14:30" in Lagos time — used in exports. */
export const lagosStamp = (d: Date) => new Date(d.getTime() + OFFSET).toISOString().slice(0, 16).replace("T", " ");
const dayStart = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) - OFFSET);
const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const validDay = (v: unknown): v is string => typeof v === "string" && DAY_RE.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));

export function prettyDay(day: string, withYear = true) {
  const [y, m, d] = day.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]}${withYear ? ` ${y}` : ""}`;
}

export function resolveRange(params: { range?: string; from?: string; to?: string }): ReportRange {
  const today = lagosDay(new Date());
  const make = (key: string, label: string, fromDay: string | null, toDay: string): ReportRange => ({
    key,
    label,
    fromDay,
    toDay,
    createdAt: { ...(fromDay ? { gte: dayStart(fromDay) } : {}), lt: dayStart(addDays(toDay, 1)) },
  });

  if (params.range === "custom" && validDay(params.from) && validDay(params.to)) {
    const [a, b] = params.from <= params.to ? [params.from, params.to] : [params.to, params.from];
    return make("custom", `${prettyDay(a)} – ${prettyDay(b)}`, a, b);
  }

  const monthStart = `${today.slice(0, 8)}01`;
  switch (params.range) {
    case "today":
      return make("today", "Today", today, today);
    case "7d":
      return make("7d", "Last 7 days", addDays(today, -6), today);
    case "month":
      return make("month", "This month", monthStart, today);
    case "last-month": {
      const lastDay = addDays(monthStart, -1);
      return make("last-month", "Last month", `${lastDay.slice(0, 8)}01`, lastDay);
    }
    case "year":
      return make("year", "This year", `${today.slice(0, 4)}-01-01`, today);
    case "all":
      return make("all", "All time", null, today);
    default:
      return make("30d", "Last 30 days", addDays(today, -29), today);
  }
}

/** Query string that reproduces a range (for export links). */
export function rangeQuery(range: ReportRange) {
  return range.key === "custom" ? `range=custom&from=${range.fromDay}&to=${range.toDay}` : `range=${range.key}`;
}

type OrderRow = { status: string; paymentStatus: string };

/**
 * "Earned" = the vendor has confirmed the order (or it was paid) and it was not
 * cancelled. Pending-WhatsApp orders are not counted as revenue yet.
 */
export const isEarned = (o: OrderRow) =>
  o.status !== "CANCELLED" && (o.paymentStatus === "PAID" || o.status === "CONFIRMED" || o.status === "PREPARING" || o.status === "COMPLETED");

export type SeriesPoint = { key: string; label: string; full: string; revenue: number; orders: number };

export async function getReport(range: ReportRange) {
  const [orders, topDishes, bookings] = await Promise.all([
    prisma.order.findMany({
      where: { createdAt: range.createdAt },
      orderBy: { createdAt: "asc" },
      select: { status: true, paymentStatus: true, paymentMethod: true, fulfilment: true, zoneName: true, total: true, createdAt: true },
    }),
    prisma.orderItem.groupBy({
      by: ["name"],
      where: { order: { createdAt: range.createdAt, status: { not: "CANCELLED" } } },
      _sum: { quantity: true, lineTotal: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 10,
    }),
    prisma.booking.findMany({ where: { createdAt: range.createdAt }, select: { type: true, status: true } }),
  ]);

  const earned = orders.filter(isEarned);
  const revenue = earned.reduce((sum, o) => sum + o.total, 0);
  const paid = orders.filter((o) => o.status !== "CANCELLED" && o.paymentStatus === "PAID").reduce((sum, o) => sum + o.total, 0);
  const pendingValue = orders.filter((o) => o.status === "PENDING" && o.paymentStatus !== "PAID").reduce((sum, o) => sum + o.total, 0);

  const tally = <K extends string>(rows: typeof orders, pick: (o: (typeof orders)[number]) => K) => {
    const map = new Map<K, { count: number; revenue: number }>();
    for (const o of rows) {
      const k = pick(o);
      const entry = map.get(k) ?? { count: 0, revenue: 0 };
      entry.count += 1;
      if (isEarned(o)) entry.revenue += o.total;
      map.set(k, entry);
    }
    return [...map.entries()].map(([key, v]) => ({ key, ...v })).sort((a, b) => b.count - a.count);
  };

  // ── Revenue over time: one column per day, or per month for long ranges ──
  const firstDay = range.fromDay ?? (orders[0] ? lagosDay(orders[0].createdAt) : range.toDay);
  const spanDays = Math.round((Date.parse(range.toDay) - Date.parse(firstDay)) / DAY) + 1;
  const monthly = spanDays > 62;
  const series: SeriesPoint[] = [];
  const index = new Map<string, SeriesPoint>();
  if (monthly) {
    let [y, m] = firstDay.split("-").map(Number);
    const [endY, endM] = range.toDay.split("-").map(Number);
    while (y < endY || (y === endY && m <= endM)) {
      const key = `${y}-${String(m).padStart(2, "0")}`;
      const point = { key, label: `${MONTHS[m - 1]} ${String(y).slice(2)}`, full: `${MONTHS[m - 1]} ${y}`, revenue: 0, orders: 0 };
      series.push(point);
      index.set(key, point);
      m += 1;
      if (m > 12) [y, m] = [y + 1, 1];
    }
  } else {
    for (let i = 0; i < spanDays; i++) {
      const key = addDays(firstDay, i);
      const point = { key, label: prettyDay(key, false), full: prettyDay(key), revenue: 0, orders: 0 };
      series.push(point);
      index.set(key, point);
    }
  }
  for (const o of earned) {
    const day = lagosDay(o.createdAt);
    const point = index.get(monthly ? day.slice(0, 7) : day);
    if (point) {
      point.revenue += o.total;
      point.orders += 1;
    }
  }

  return {
    totals: {
      orders: orders.length,
      earnedOrders: earned.length,
      cancelled: orders.filter((o) => o.status === "CANCELLED").length,
      revenue,
      average: earned.length ? Math.round(revenue / earned.length) : 0,
      paid,
      owed: revenue - paid,
      pendingValue,
      bookings: bookings.length,
      trainingBookings: bookings.filter((b) => b.type === "TRAINING").length,
      cateringBookings: bookings.filter((b) => b.type === "CATERING").length,
    },
    byStatus: tally(orders, (o) => o.status),
    byPayment: tally(orders, (o) => o.paymentMethod),
    byFulfilment: tally(orders, (o) => (o.fulfilment === "PICKUP" ? "Pickup" : o.zoneName ? `Delivery · ${o.zoneName}` : "Delivery")),
    topDishes: topDishes.map((d) => ({ name: d.name, quantity: d._sum.quantity ?? 0, revenue: d._sum.lineTotal ?? 0 })),
    series,
    seriesUnit: monthly ? ("month" as const) : ("day" as const),
  };
}
