import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Download } from "lucide-react";
import { getStaff } from "@/auth";
import { getSettings } from "@/lib/settings";
import { formatMoney } from "@/lib/money";
import { ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS } from "@/lib/constants";
import { RANGE_PRESETS, getReport, lagosDay, prettyDay, rangeQuery, resolveRange } from "@/lib/reports";
import { PageHeader, Panel } from "@/components/admin/page-header";
import { RevenueChart } from "@/components/admin/revenue-chart";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Reports" };

type Search = Promise<{ range?: string; from?: string; to?: string }>;

export default async function ReportsPage({ searchParams }: { searchParams: Search }) {
  const me = await getStaff();
  if (me?.role !== "ADMIN") redirect("/admin");

  const range = resolveRange(await searchParams);
  const [settings, report] = await Promise.all([getSettings(), getReport(range)]);
  const money = (v: number) => formatMoney(v, settings.currency);
  const t = report.totals;
  const qs = rangeQuery(range);
  const today = lagosDay(new Date());

  const period = range.fromDay
    ? range.fromDay === range.toDay
      ? prettyDay(range.toDay)
      : `${prettyDay(range.fromDay)} – ${prettyDay(range.toDay)}`
    : `Everything up to ${prettyDay(range.toDay)}`;

  const tiles = [
    { label: "Revenue", value: money(t.revenue), sub: `${t.earnedOrders} confirmed ${t.earnedOrders === 1 ? "order" : "orders"}` },
    { label: "Orders received", value: String(t.orders), sub: t.cancelled ? `${t.cancelled} cancelled` : "none cancelled" },
    { label: "Average order", value: money(t.average), sub: "per confirmed order" },
    { label: "Money received", value: money(t.paid), sub: t.owed > 0 ? `${money(t.owed)} still to collect` : "nothing outstanding" },
  ];

  const exports = [
    { type: "orders", label: "Orders", hint: "One row per order" },
    { type: "items", label: "Items sold", hint: "One row per dish line" },
    { type: "bookings", label: "Bookings", hint: "Training & catering" },
  ];

  return (
    <>
      <PageHeader title="Reports" description="How the kitchen is doing over any period, with spreadsheets you can download." />

      {/* Period picker — one row above everything it controls */}
      <div className="mb-6 rounded-xl border border-charcoal/10 bg-card p-3 shadow-soft sm:p-4">
        <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
          {RANGE_PRESETS.map((p) => (
            <Link
              key={p.key}
              href={`/admin/reports?range=${p.key}`}
              aria-current={range.key === p.key ? "page" : undefined}
              className={cn(
                "shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
                range.key === p.key ? "border-charcoal bg-charcoal text-cream" : "border-charcoal/15 hover:border-charcoal/40",
              )}
            >
              {p.label}
            </Link>
          ))}
        </div>
        <form method="get" className="mt-3 flex flex-wrap items-end gap-2 border-t border-charcoal/10 pt-3">
          <input type="hidden" name="range" value="custom" />
          <label className="text-xs font-semibold text-muted-foreground">
            From
            <Input type="date" name="from" required max={today} defaultValue={range.fromDay ?? ""} className="mt-1 h-10 w-40" />
          </label>
          <label className="text-xs font-semibold text-muted-foreground">
            To
            <Input type="date" name="to" required max={today} defaultValue={range.toDay} className="mt-1 h-10 w-40" />
          </label>
          <Button type="submit" variant="outline" size="sm" className="h-10">
            Show these dates
          </Button>
          <p className="ml-auto self-center text-sm font-medium">{period}</p>
        </form>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((tile) => (
          <div key={tile.label} className="rounded-xl border border-charcoal/10 bg-card p-4 shadow-soft">
            <p className="text-sm font-semibold">{tile.label}</p>
            <p className="mt-2 break-words font-serif text-2xl font-medium tabular-nums sm:text-3xl">{tile.value}</p>
            <p className="mt-1 text-xs text-muted-foreground">{tile.sub}</p>
          </div>
        ))}
      </div>
      {t.pendingValue > 0 && (
        <p className="mt-3 rounded-lg border border-saffron/40 bg-saffron-soft/50 px-4 py-2.5 text-sm">
          <strong className="font-semibold">{money(t.pendingValue)}</strong> more is sitting in orders still awaiting confirmation. It counts as revenue once you
          confirm them.{" "}
          <Link href="/admin/orders?status=PENDING" className="font-semibold text-terracotta underline-offset-4 hover:underline">
            Review pending orders
          </Link>
        </p>
      )}

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Panel title={report.seriesUnit === "day" ? "Revenue by day" : "Revenue by month"}>
            <RevenueChart data={report.series} currency={settings.currency} unit={report.seriesUnit} />
          </Panel>

          <Panel title="Best sellers" description="Dishes ranked by portions sold. Cancelled orders are left out.">
            {report.topDishes.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing sold in this period.</p>
            ) : (
              <table className="w-full text-sm">
                <thead className="text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="pb-2 font-semibold">Dish</th>
                    <th className="pb-2 text-right font-semibold">Sold</th>
                    <th className="pb-2 text-right font-semibold">Sales</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-charcoal/10">
                  {report.topDishes.map((d, i) => (
                    <tr key={d.name}>
                      <td className="py-2.5 pr-3">
                        <span className="mr-2 text-xs tabular-nums text-muted-foreground">{i + 1}</span>
                        {d.name}
                      </td>
                      <td className="py-2.5 text-right tabular-nums">{d.quantity}</td>
                      <td className="py-2.5 pl-3 text-right tabular-nums">{money(d.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Download spreadsheets" description={`CSV files for ${range.label.toLowerCase()}. They open in Excel and Google Sheets.`}>
            <ul className="space-y-2">
              {exports.map((e) => (
                <li key={e.type}>
                  <a
                    href={`/api/admin/export?type=${e.type}&${qs}`}
                    download
                    className="flex items-center justify-between gap-3 rounded-lg border border-charcoal/15 px-3.5 py-3 transition-colors hover:border-charcoal/40 hover:bg-cream-deep/40"
                  >
                    <span>
                      <span className="block text-sm font-semibold">{e.label}</span>
                      <span className="block text-xs text-muted-foreground">{e.hint}</span>
                    </span>
                    <Download className="h-4 w-4 shrink-0 text-terracotta" />
                  </a>
                </li>
              ))}
            </ul>
          </Panel>

          <Breakdown title="Order status" rows={report.byStatus.map((r) => ({ label: ORDER_STATUS_LABELS[r.key as keyof typeof ORDER_STATUS_LABELS] ?? r.key, count: r.count }))} />
          <Breakdown
            title="How customers pay"
            rows={report.byPayment.map((r) => ({
              label: PAYMENT_METHOD_LABELS[r.key as keyof typeof PAYMENT_METHOD_LABELS] ?? r.key,
              count: r.count,
              value: money(r.revenue),
            }))}
          />
          <Breakdown title="Delivery or pickup" rows={report.byFulfilment.map((r) => ({ label: r.key, count: r.count, value: money(r.revenue) }))} />

          <Panel title="Bookings received">
            <p className="font-serif text-3xl font-medium tabular-nums">{t.bookings}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {t.trainingBookings} training · {t.cateringBookings} catering
            </p>
          </Panel>
        </div>
      </div>
    </>
  );
}

function Breakdown({ title, rows }: { title: string; rows: { label: string; count: number; value?: string }[] }) {
  return (
    <Panel title={title}>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">No orders in this period.</p>
      ) : (
        <ul className="divide-y divide-charcoal/10 text-sm">
          {rows.map((r) => (
            <li key={r.label} className="flex items-baseline justify-between gap-3 py-2">
              <span className="min-w-0">{r.label}</span>
              <span className="shrink-0 text-right tabular-nums">
                <span className="font-semibold">{r.count}</span>
                {r.value && <span className="ml-2 text-xs text-muted-foreground">{r.value}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
