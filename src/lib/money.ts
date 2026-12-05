export type CurrencyCode = "NGN" | "USD" | "GBP";

export const CURRENCIES: Record<CurrencyCode, { symbol: string; label: string }> = {
  NGN: { symbol: "₦", label: "Nigerian Naira (₦)" },
  USD: { symbol: "$", label: "US Dollar ($)" },
  GBP: { symbol: "£", label: "British Pound (£)" },
};

/** Formats an amount held in minor units (kobo / cents / pence). */
export function formatMoney(minor: number, currency: CurrencyCode = "NGN") {
  const major = minor / 100;
  const hasFraction = minor % 100 !== 0;
  const formatted = major.toLocaleString("en-US", {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  });
  return `${CURRENCIES[currency]?.symbol ?? ""}${formatted}`;
}

/** Parses what a person types ("3,500" / "12.50") into minor units. Returns null if invalid. */
export function toMinor(input: string | number | null | undefined): number | null {
  if (input === null || input === undefined) return null;
  const cleaned = String(input).replace(/[^\d.]/g, "");
  if (!cleaned) return null;
  const value = Number(cleaned);
  if (!Number.isFinite(value) || value < 0) return null;
  return Math.round(value * 100);
}

/** Minor units → plain string for an <input> ("350000" → "3500"). */
export function toMajorInput(minor: number | null | undefined) {
  if (minor === null || minor === undefined) return "";
  return minor % 100 === 0 ? String(minor / 100) : (minor / 100).toFixed(2);
}
