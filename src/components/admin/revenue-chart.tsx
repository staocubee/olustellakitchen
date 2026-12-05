"use client";

import { useState } from "react";
import { CURRENCIES, formatMoney, type CurrencyCode } from "@/lib/money";
import { cn } from "@/lib/utils";

type Point = { key: string; label: string; full: string; revenue: number; orders: number };

/** Rounds the axis top up to a tidy number (1, 2, 2.5, 5 × 10ⁿ) so gridlines read cleanly. */
function niceMax(value: number) {
  if (value <= 0) return 4;
  const rough = value / 4;
  const pow = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= rough) ?? rough;
  return step * 4;
}

export function RevenueChart({ data, currency, unit }: { data: Point[]; currency: CurrencyCode; unit: "day" | "month" }) {
  const [active, setActive] = useState<number | null>(null);
  const [asTable, setAsTable] = useState(false);

  const symbol = CURRENCIES[currency]?.symbol ?? "";
  const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
  const top = niceMax(Math.max(...data.map((d) => d.revenue), 0) / 100); // major units
  const ticks = [0, 1, 2, 3, 4].map((i) => (top / 4) * i);
  const n = data.length;
  const labelEvery = Math.max(1, Math.ceil(n / 6));
  const hasData = data.some((d) => d.revenue > 0);
  const point = active !== null ? data[active] : null;

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">Confirmed and paid orders, by {unit}.</p>
        <button
          type="button"
          onClick={() => setAsTable((v) => !v)}
          className="shrink-0 text-xs font-semibold text-terracotta underline-offset-4 hover:underline"
          aria-pressed={asTable}
        >
          {asTable ? "Show chart" : "Show as table"}
        </button>
      </div>

      {asTable ? (
        <div className="max-h-80 overflow-auto rounded-lg border border-charcoal/10">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-cream-deep text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-semibold">{unit === "day" ? "Day" : "Month"}</th>
                <th className="px-3 py-2 text-right font-semibold">Orders</th>
                <th className="px-3 py-2 text-right font-semibold">Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-charcoal/10">
              {data.map((d) => (
                <tr key={d.key}>
                  <td className="px-3 py-2">{d.full}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{d.orders}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatMoney(d.revenue, currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="relative pl-12" onMouseLeave={() => setActive(null)}>
          {/* Plot */}
          <div className="relative h-52">
            {ticks.map((t, i) => (
              <div key={i} className="absolute inset-x-0" style={{ bottom: `${(i / 4) * 100}%` }}>
                <div className={cn("border-t", i === 0 ? "border-charcoal/30" : "border-charcoal/10")} />
                <span className="absolute -left-12 w-10 -translate-y-1/2 text-right text-[0.68rem] tabular-nums text-muted-foreground">
                  {i === 0 ? "0" : `${symbol}${compact.format(t)}`}
                </span>
              </div>
            ))}

            <div className="absolute inset-0 flex items-end">
              {data.map((d, i) => {
                const pct = Math.min(100, (d.revenue / 100 / top) * 100);
                return (
                  <div
                    key={d.key}
                    role="img"
                    tabIndex={0}
                    aria-label={`${d.full}: ${formatMoney(d.revenue, currency)} from ${d.orders} ${d.orders === 1 ? "order" : "orders"}`}
                    onMouseEnter={() => setActive(i)}
                    onFocus={() => setActive(i)}
                    onBlur={() => setActive(null)}
                    onClick={() => setActive(i)}
                    className={cn(
                      "flex h-full min-w-0 flex-1 cursor-default items-end justify-center px-px outline-none focus-visible:bg-charcoal/10",
                      active === i && "bg-charcoal/[0.06]",
                    )}
                  >
                    <div
                      className="w-full max-w-6 rounded-t-[4px] bg-terracotta"
                      style={{ height: `${pct}%`, minHeight: d.revenue > 0 ? 2 : 0 }}
                    />
                  </div>
                );
              })}
            </div>

            {!hasData && (
              <p className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">No confirmed orders in this period yet.</p>
            )}

            {point && active !== null && (
              <div
                className="pointer-events-none absolute top-0 z-10 w-max max-w-[14rem] rounded-lg border border-charcoal/10 bg-background px-3 py-2 text-xs shadow-lift"
                style={
                  active < n / 2
                    ? { left: `calc(${((active + 1) / n) * 100}% + 6px)` }
                    : { right: `calc(${((n - active) / n) * 100}% + 6px)` }
                }
              >
                <p className="font-semibold">{point.full}</p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums">{formatMoney(point.revenue, currency)}</p>
                <p className="text-muted-foreground">
                  {point.orders} {point.orders === 1 ? "order" : "orders"}
                </p>
              </div>
            )}
          </div>

          {/* X axis labels — a handful, never one per column */}
          <div className="relative mt-2 h-4">
            {data.map((d, i) => {
              const last = i === n - 1;
              if (i % labelEvery !== 0 && !last) return null;
              if (!last && n - 1 - i < labelEvery) return null; // would collide with the final label
              return (
                <span
                  key={d.key}
                  className={cn(
                    "absolute whitespace-nowrap text-[0.68rem] text-muted-foreground",
                    i === 0 ? "translate-x-0" : last ? "-translate-x-full" : "-translate-x-1/2",
                  )}
                  style={{ left: i === 0 ? 0 : last ? "100%" : `${((i + 0.5) / n) * 100}%` }}
                >
                  {d.label}
                </span>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
