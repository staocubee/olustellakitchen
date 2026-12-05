import { prisma } from "@/lib/db";
import { emailConfigured, emailLayout, escapeHtml, sendEmail, siteUrl } from "@/lib/email";
import { formatMoney } from "@/lib/money";
import { PAYMENT_METHOD_LABELS } from "@/lib/constants";
import { formatDate, formatDateString, formatTimeString } from "@/lib/utils";
import { addOnNames, waLink } from "@/lib/whatsapp";

/** Who gets alert emails: the list saved in Admin → Settings. */
async function recipients() {
  if (!emailConfigured()) return null;
  const settings = await prisma.siteSettings.findUnique({ where: { id: "site" } });
  const list = (settings?.notifyEmails ?? "").split(",").map((e) => e.trim()).filter(Boolean);
  return settings && list.length ? { settings, list } : null;
}

const row = (label: string, value: string) =>
  `<tr><td style="padding:4px 12px 4px 0;color:#6b625a;vertical-align:top;white-space:nowrap">${escapeHtml(label)}</td><td style="padding:4px 0">${escapeHtml(value)}</td></tr>`;

/** Emails the vendor about a new order. Safe to call without awaiting the result. */
export async function notifyNewOrder(orderId: string) {
  try {
    const target = await recipients();
    if (!target) return;
    const order = await prisma.order.findUnique({ where: { id: orderId }, include: { items: true } });
    if (!order) return;

    const money = (v: number) => formatMoney(v, order.currency);
    const when =
      order.deliveryDate || order.deliveryTime
        ? [order.deliveryDate && formatDateString(order.deliveryDate), order.deliveryTime && formatTimeString(order.deliveryTime)].filter(Boolean).join(", ")
        : "As soon as possible";
    const fulfilment = order.fulfilment === "DELIVERY" ? `Delivery${order.zoneName ? ` (${order.zoneName})` : ""}` : "Pickup";

    const itemLines = order.items.map((i) => {
      const extras = addOnNames(i.addOns);
      return `${i.quantity} × ${i.name} (${i.variantName})${extras.length ? ` + ${extras.join(", ")}` : ""} — ${money(i.lineTotal)}${i.note ? `\n    Note: ${i.note}` : ""}`;
    });

    const adminLink = `${siteUrl()}/admin/orders?q=${encodeURIComponent(order.reference)}`;
    const text = [
      `New order ${order.reference} — ${money(order.total)}`,
      "",
      ...itemLines,
      "",
      `Subtotal: ${money(order.subtotal)}`,
      order.deliveryNote ? `Delivery fee: to confirm (${order.deliveryNote})` : `Delivery fee: ${money(order.deliveryFee)}`,
      order.deliveryNote ? `Total before delivery: ${money(order.total)}` : `Total: ${money(order.total)}`,
      "",
      `Customer: ${order.customerName} (${order.phone})`,
      `${fulfilment}${order.address ? ` — ${order.address}` : ""}`,
      `When: ${when}`,
      `Payment: ${PAYMENT_METHOD_LABELS[order.paymentMethod]}`,
      order.notes ? `Notes: ${order.notes}` : "",
      "",
      `Open in admin: ${adminLink}`,
      `WhatsApp the customer: ${waLink(order.phone, undefined, target.settings.countryCode)}`,
    ]
      .filter((l) => l !== "")
      .join("\n");

    const html = emailLayout(
      `New order ${order.reference}`,
      `<p style="margin:0 0 14px;font-size:22px;font-weight:bold">${escapeHtml(money(order.total))}</p>
       <ul style="margin:0 0 16px;padding-left:18px">${order.items
         .map((i) => {
           const extras = addOnNames(i.addOns);
           return `<li style="margin-bottom:6px"><strong>${i.quantity} × ${escapeHtml(i.name)}</strong> (${escapeHtml(i.variantName)})${extras.length ? `<br><span style="color:#6b625a">+ ${escapeHtml(extras.join(", "))}</span>` : ""}${i.note ? `<br><em>Note: ${escapeHtml(i.note)}</em>` : ""}</li>`;
         })
         .join("")}</ul>
       <table style="border-collapse:collapse;font-size:14px">
         ${row("Customer", `${order.customerName} · ${order.phone}`)}
         ${row(fulfilment, order.address ?? "—")}
         ${row("When", when)}
         ${row("Payment", PAYMENT_METHOD_LABELS[order.paymentMethod])}
         ${order.notes ? row("Notes", order.notes) : ""}
       </table>
       <p style="margin:16px 0 0"><a href="${escapeHtml(waLink(order.phone, undefined, target.settings.countryCode))}" style="color:#178544;font-weight:bold">Message the customer on WhatsApp</a></p>`,
      { label: "Open order in admin", href: adminLink },
    );

    await sendEmail({
      to: target.list,
      subject: `New order ${order.reference} — ${money(order.total)} — ${order.customerName}`,
      text,
      html,
    });
  } catch (error) {
    console.error("notifyNewOrder failed", error);
  }
}

/** Emails the vendor about a new training or catering request. */
export async function notifyNewBooking(bookingId: string) {
  try {
    const target = await recipients();
    if (!target) return;
    const b = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!b) return;

    const kind = b.type === "TRAINING" ? "Training booking" : "Catering request";
    const facts: [string, string | null][] = [
      ["Customer", `${b.customerName} · ${b.phone}`],
      ["Email", b.email],
      [b.type === "TRAINING" ? "Course" : "Package", b.packageTitle],
      ["Service", b.serviceKind],
      ["Occasion", b.eventType],
      ["Date", b.eventDate ? formatDate(b.eventDate) : null],
      [b.type === "TRAINING" ? "Participants" : "Guests", b.guestCount ? String(b.guestCount) : null],
      ["Location", b.location],
      ["Cuisine", b.cuisine],
      ["Budget", b.budget ? formatMoney(b.budget, b.currency) : null],
      ["Message", b.message],
    ];
    const present = facts.filter((f): f is [string, string] => Boolean(f[1]));
    const adminLink = `${siteUrl()}/admin/bookings`;

    await sendEmail({
      to: target.list,
      subject: `${kind} ${b.reference} — ${b.customerName}`,
      text: [`${kind} ${b.reference}`, "", ...present.map(([k, v]) => `${k}: ${v}`), "", `Open in admin: ${adminLink}`].join("\n"),
      html: emailLayout(
        `${kind} ${b.reference}`,
        `<table style="border-collapse:collapse;font-size:14px">${present.map(([k, v]) => row(k, v)).join("")}</table>
         <p style="margin:16px 0 0"><a href="${escapeHtml(waLink(b.phone, undefined, target.settings.countryCode))}" style="color:#178544;font-weight:bold">Message the customer on WhatsApp</a></p>`,
        { label: "Open bookings in admin", href: adminLink },
      ),
    });
  } catch (error) {
    console.error("notifyNewBooking failed", error);
  }
}
