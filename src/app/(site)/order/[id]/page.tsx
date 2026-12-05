import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Clock } from "lucide-react";
import { prisma } from "@/lib/db";
import { getSettings, toPublicSettings } from "@/lib/settings";
import { formatMoney } from "@/lib/money";
import { addOnNames, buildOrderMessage, waLink } from "@/lib/whatsapp";
import { ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS, STATUS_TONE } from "@/lib/constants";
import { cn, formatDateString, formatTimeString } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { BankDetails } from "@/components/site/bank-details";
import { PayOnlineButton, ReceiptUpload, WhatsAppLaunch } from "@/components/site/confirmation";

export const metadata: Metadata = { title: "Your order", robots: { index: false } };

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ wa?: string; paid?: string }>;
}) {
  const [{ id }, query, settings] = await Promise.all([params, searchParams, getSettings()]);
  const order = await prisma.order.findUnique({ where: { id }, include: { items: true } });
  if (!order) notFound();

  const pub = toPublicSettings(settings);
  const money = (v: number) => formatMoney(v, order.currency);
  const waUrl = waLink(settings.whatsappNumber, buildOrderMessage(order, settings.brandName), settings.countryCode);
  const paid = order.paymentStatus === "PAID";
  const online = order.paymentMethod === "ONLINE";
  const open = order.status !== "CANCELLED" && order.status !== "COMPLETED";
  const awaitingGateway = online && !paid && query.paid === "1";

  return (
    <div className="container max-w-3xl pb-24 pt-10 md:pt-14">
      <div className="flex items-start gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
          <CheckCircle2 className="h-6 w-6" />
        </span>
        <div>
          <p className="eyebrow">Order {order.reference}</p>
          <h1 className="mt-2 text-3xl font-medium sm:text-4xl">
            {order.status === "PENDING" && !paid ? "Order saved — one last step." : `Thank you, ${order.customerName.split(" ")[0]}.`}
          </h1>
          <span className={cn("mt-3 inline-flex rounded-full border px-3 py-1 text-xs font-semibold", STATUS_TONE[order.status])}>
            {ORDER_STATUS_LABELS[order.status]}
            {paid && order.status !== "CONFIRMED" ? " · Paid" : ""}
          </span>
        </div>
      </div>

      {/* Next step */}
      {open && (
        <section className="mt-8 rounded-2xl border border-charcoal/10 bg-card p-5 shadow-soft sm:p-6">
          {online && !paid ? (
            <>
              <h2 className="text-xl font-medium">Pay for your order</h2>
              {awaitingGateway ? (
                <p className="mt-2 flex items-start gap-2 text-sm leading-relaxed text-muted-foreground">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-saffron-deep" />
                  We&apos;re waiting for your bank to confirm the payment. This usually takes under a minute — refresh this page
                  to check. If the payment didn&apos;t go through, you can try again below.
                </p>
              ) : (
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Pay {money(order.total)} securely by card. Your order is confirmed as soon as the payment is received.
                </p>
              )}
              <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-start">
                {pub.onlinePaymentEnabled && (
                  <PayOnlineButton orderId={order.id} label={awaitingGateway ? "Try payment again" : `Pay ${money(order.total)} now`} />
                )}
                <WhatsAppLaunch url={waUrl} label="Message us on WhatsApp" />
              </div>
            </>
          ) : (
            <>
              <h2 className="text-xl font-medium">
                {order.status === "PENDING" ? "Send your order on WhatsApp to confirm it" : "Need to reach us about this order?"}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {order.status === "PENDING"
                  ? "We've saved your order. Tap the button and press send — your order details are already typed out for you. We'll reply to confirm."
                  : "Tap the button to open our WhatsApp chat with your order details."}
              </p>
              <div className="mt-5">
                <WhatsAppLaunch
                  url={waUrl}
                  auto={query.wa === "1" && order.status === "PENDING"}
                  label={order.status === "PENDING" ? "Send order on WhatsApp" : "Open WhatsApp chat"}
                />
              </div>
            </>
          )}

          {order.paymentMethod === "BANK_TRANSFER" && !paid && (
            <div className="mt-6 space-y-4 border-t border-charcoal/10 pt-6">
              {order.deliveryNote && (
                <p className="rounded-lg border border-saffron/40 bg-saffron-soft/50 px-4 py-3 text-sm leading-relaxed">
                  <strong className="font-semibold">Please wait before paying.</strong> We will confirm your delivery fee ({order.deliveryNote}) on WhatsApp, and the
                  final amount will show here.
                </p>
              )}
              <BankDetails settings={settings} amount={money(order.total)} reference={order.reference} />
              {pub.uploadsEnabled ? (
                <ReceiptUpload kind="order" id={order.id} hasReceipt={Boolean(order.receiptUrl)} />
              ) : (
                <p className="text-sm text-muted-foreground">After paying, send a screenshot of your receipt in the WhatsApp chat.</p>
              )}
            </div>
          )}

          {order.paymentMethod === "PAY_ON_DELIVERY" && !paid && (
            <p className="mt-6 border-t border-charcoal/10 pt-5 text-sm text-muted-foreground">
              You chose to pay on {order.fulfilment === "DELIVERY" ? "delivery" : "pickup"} — please have {money(order.total)} ready.
            </p>
          )}
        </section>
      )}

      {/* Summary */}
      <section className="mt-6 rounded-2xl border border-charcoal/10 bg-card p-5 shadow-soft sm:p-6">
        <h2 className="text-xl font-medium">Order summary</h2>
        <ul className="mt-3 divide-y divide-charcoal/10">
          {order.items.map((item) => {
            const extras = addOnNames(item.addOns);
            return (
              <li key={item.id} className="flex justify-between gap-4 py-3 text-sm">
                <div>
                  <p className="font-medium">
                    {item.quantity} × {item.name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {item.variantName}
                    {extras.length > 0 && ` · + ${extras.join(", ")}`}
                  </p>
                  {item.note && <p className="mt-0.5 text-xs italic text-muted-foreground">“{item.note}”</p>}
                </div>
                <p className="shrink-0 font-medium tabular-nums">{money(item.lineTotal)}</p>
              </li>
            );
          })}
        </ul>
        <dl className="space-y-2 border-t border-charcoal/10 pt-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Subtotal</dt>
            <dd className="tabular-nums">{money(order.subtotal)}</dd>
          </div>
          {order.fulfilment === "DELIVERY" && (
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Delivery{order.zoneName ? ` · ${order.zoneName}` : ""}</dt>
              <dd className="tabular-nums">{order.deliveryNote ?? (order.deliveryFee === 0 ? "Free" : money(order.deliveryFee))}</dd>
            </div>
          )}
          <div className="flex items-baseline justify-between border-t border-charcoal/10 pt-3">
            <dt className="font-semibold">{order.deliveryNote ? "Total before delivery" : "Total"}</dt>
            <dd className="font-serif text-2xl font-medium tabular-nums">{money(order.total)}</dd>
          </div>
        </dl>

        <dl className="mt-6 grid gap-4 border-t border-charcoal/10 pt-5 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {order.fulfilment === "DELIVERY" ? "Delivering to" : "Pickup"}
            </dt>
            <dd className="mt-1 leading-relaxed">
              {order.customerName} · {order.phone}
              <br />
              {order.fulfilment === "DELIVERY" ? order.address : (settings.pickupAddress ?? "We'll share the pickup address on WhatsApp.")}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">When</dt>
            <dd className="mt-1">
              {order.deliveryDate || order.deliveryTime
                ? [order.deliveryDate && formatDateString(order.deliveryDate), order.deliveryTime && formatTimeString(order.deliveryTime)]
                    .filter(Boolean)
                    .join(", ")
                : "As soon as possible"}
            </dd>
            <dt className="mt-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Payment</dt>
            <dd className="mt-1">
              {PAYMENT_METHOD_LABELS[order.paymentMethod]} · {paid ? "Paid" : "Not yet paid"}
            </dd>
          </div>
        </dl>
      </section>

      <div className="mt-8 text-center">
        <Button asChild variant="ghost">
          <Link href="/menu">Back to the menu</Link>
        </Button>
      </div>
    </div>
  );
}
