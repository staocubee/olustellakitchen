import { formatMoney, type CurrencyCode } from "@/lib/money";
import { PAYMENT_METHOD_LABELS, type PaymentMethodValue } from "@/lib/constants";
import { formatDate, formatDateString, formatTimeString } from "@/lib/utils";

/**
 * Turns whatever a person typed into the digits-only international format
 * wa.me needs: "0803 123 4567" → "2348031234567", "+44 7700 900123" → "447700900123".
 */
export function normalizePhone(input: string, countryCode = "234") {
  const trimmed = input.trim();
  let digits = trimmed.replace(/\D/g, "");
  if (!digits) return "";
  if (trimmed.startsWith("+")) return digits;
  if (digits.startsWith("00")) return digits.slice(2);
  if (digits.startsWith("0")) digits = countryCode + digits.slice(1);
  return digits;
}

export function waLink(number: string, text?: string, countryCode = "234") {
  const base = `https://wa.me/${normalizePhone(number, countryCode)}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

type OrderForMessage = {
  reference: string;
  fulfilment: "DELIVERY" | "PICKUP";
  customerName: string;
  phone: string;
  address: string | null;
  zoneName: string | null;
  deliveryDate: string | null;
  deliveryTime: string | null;
  notes: string | null;
  currency: CurrencyCode;
  subtotal: number;
  deliveryFee: number;
  deliveryNote?: string | null;
  total: number;
  paymentMethod: PaymentMethodValue;
  items: {
    name: string;
    variantName: string;
    quantity: number;
    lineTotal: number;
    note: string | null;
    addOns: unknown;
  }[];
};

export function addOnNames(addOns: unknown): string[] {
  if (!Array.isArray(addOns)) return [];
  return addOns
    .map((a) => (a && typeof a === "object" && "name" in a ? String((a as { name: unknown }).name) : ""))
    .filter(Boolean);
}

function whenLine(date: string | null, time: string | null) {
  if (!date && !time) return "As soon as possible";
  return [date ? formatDateString(date) : null, time ? formatTimeString(time) : null].filter(Boolean).join(", ");
}

/** The pre-filled message the CUSTOMER sends to the vendor to confirm an order. */
export function buildOrderMessage(order: OrderForMessage, brandName: string) {
  const money = (v: number) => formatMoney(v, order.currency);
  const out: string[] = [];

  out.push(`*NEW ORDER — ${order.reference}*`);
  out.push(`Hello ${brandName}, I'd like to confirm this order:`);
  out.push("");
  out.push("*ITEMS*");
  order.items.forEach((item, i) => {
    out.push(`${i + 1}. ${item.quantity} × ${item.name} (${item.variantName}) — ${money(item.lineTotal)}`);
    const extras = addOnNames(item.addOns);
    if (extras.length) out.push(`    + ${extras.join(", ")}`);
    if (item.note) out.push(`    Note: ${item.note}`);
  });
  out.push("");
  out.push(`Subtotal: ${money(order.subtotal)}`);
  if (order.fulfilment === "DELIVERY") {
    out.push(`Delivery${order.zoneName ? ` (${order.zoneName})` : ""}: ${order.deliveryNote ? `${order.deliveryNote} (please confirm)` : money(order.deliveryFee)}`);
  }
  out.push(order.deliveryNote ? `*TOTAL before delivery: ${money(order.total)}*` : `*TOTAL: ${money(order.total)}*`);
  out.push("");
  out.push(order.fulfilment === "DELIVERY" ? "*DELIVERY DETAILS*" : "*PICKUP DETAILS*");
  out.push(`Name: ${order.customerName}`);
  out.push(`Phone: ${order.phone}`);
  if (order.fulfilment === "DELIVERY" && order.address) out.push(`Address: ${order.address}`);
  out.push(`When: ${whenLine(order.deliveryDate, order.deliveryTime)}`);
  out.push("");
  out.push(`*PAYMENT:* ${PAYMENT_METHOD_LABELS[order.paymentMethod]}`);
  if (order.paymentMethod === "BANK_TRANSFER") out.push("I will send my transfer receipt here.");
  if (order.notes) {
    out.push("");
    out.push(`*NOTES:* ${order.notes}`);
  }
  return out.join("\n");
}

type BookingForMessage = {
  reference: string;
  type: "TRAINING" | "CATERING";
  packageTitle: string | null;
  serviceKind: string | null;
  eventType: string | null;
  customerName: string;
  phone: string;
  email: string | null;
  eventDate: Date | null;
  guestCount: number | null;
  location: string | null;
  cuisine: string | null;
  budget: number | null;
  message: string | null;
  currency: CurrencyCode;
};

/** The pre-filled message the CUSTOMER sends to the vendor for a booking request. */
export function buildBookingMessage(b: BookingForMessage, brandName: string) {
  const out: string[] = [];
  const training = b.type === "TRAINING";

  out.push(`*${training ? "TRAINING BOOKING" : "CATERING REQUEST"} — ${b.reference}*`);
  out.push(`Hello ${brandName}, I'd like to book the following:`);
  out.push("");
  if (training) {
    if (b.packageTitle) out.push(`Course: ${b.packageTitle}`);
    if (b.eventDate) out.push(`Preferred start: ${formatDate(b.eventDate)}`);
    if (b.guestCount) out.push(`Participants: ${b.guestCount}`);
  } else {
    if (b.serviceKind) out.push(`Service: ${b.serviceKind}`);
    if (b.packageTitle) out.push(`Package: ${b.packageTitle}`);
    if (b.eventType) out.push(`Occasion: ${b.eventType}`);
    if (b.eventDate) out.push(`Date: ${formatDate(b.eventDate)}`);
    if (b.guestCount) out.push(`Guests: ${b.guestCount}`);
    if (b.location) out.push(`Location: ${b.location}`);
    if (b.cuisine) out.push(`Cuisine: ${b.cuisine}`);
    if (b.budget) out.push(`Estimated budget: ${formatMoney(b.budget, b.currency)}`);
  }
  out.push("");
  out.push("*MY DETAILS*");
  out.push(`Name: ${b.customerName}`);
  out.push(`Phone: ${b.phone}`);
  if (b.email) out.push(`Email: ${b.email}`);
  if (b.message) {
    out.push("");
    out.push(`*NOTES:* ${b.message}`);
  }
  out.push("");
  out.push("Please confirm availability and next steps. Thank you!");
  return out.join("\n");
}

/** Short greeting the VENDOR sends when she taps "Message customer" in the admin. */
export function vendorGreeting(customerName: string, reference: string, brandName: string) {
  const first = customerName.trim().split(/\s+/)[0] ?? "";
  return `Hello ${first}, this is ${brandName} regarding ${reference}.`;
}
