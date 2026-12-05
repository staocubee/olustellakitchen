import type { Booking, Order, OrderItem } from "@prisma/client";
import { Bike, CalendarDays, ChefHat, GraduationCap, MapPin, MessageCircle, Paperclip, Store, Users } from "lucide-react";
import { saveBookingDeposit, setBookingStatus, setOrderDeliveryFee, setOrderPaid, setOrderStatus } from "@/actions/admin";
import { ActionSelect, ActionSwitch, AdminForm, SubmitButton } from "@/components/admin/controls";
import { Input } from "@/components/ui/input";
import {
  BOOKING_STATUSES,
  BOOKING_STATUS_LABELS,
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  STATUS_TONE,
} from "@/lib/constants";
import { formatMoney, toMajorInput } from "@/lib/money";
import { cn, formatDate, formatDateString, formatDateTime, formatTimeString } from "@/lib/utils";
import { addOnNames, vendorGreeting, waLink } from "@/lib/whatsapp";

type Brand = { brandName: string; countryCode: string };

function StatusPill({ status, label }: { status: string; label: string }) {
  return <span className={cn("inline-flex rounded-full border px-2.5 py-0.5 text-[0.7rem] font-semibold", STATUS_TONE[status])}>{label}</span>;
}

function WhatsAppCustomer({ phone, name, reference, brand }: { phone: string; name: string; reference: string; brand: Brand }) {
  return (
    <a
      href={waLink(phone, vendorGreeting(name, reference, brand.brandName), brand.countryCode)}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-whatsapp px-3.5 text-[0.8rem] font-semibold text-white transition hover:bg-whatsapp-deep"
    >
      <MessageCircle className="h-4 w-4" /> Message customer
    </a>
  );
}

function ReceiptLink({ url }: { url: string | null }) {
  if (!url) return null;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-full border border-charcoal/15 bg-white/70 px-3.5 text-[0.8rem] font-semibold hover:border-charcoal">
      <Paperclip className="h-3.5 w-3.5" /> View receipt
    </a>
  );
}

export function OrderCard({ order, brand }: { order: Order & { items: OrderItem[] }; brand: Brand }) {
  const money = (v: number) => formatMoney(v, order.currency);
  const when =
    order.deliveryDate || order.deliveryTime
      ? [order.deliveryDate && formatDateString(order.deliveryDate), order.deliveryTime && formatTimeString(order.deliveryTime)].filter(Boolean).join(", ")
      : "ASAP";

  return (
    <article className="rounded-xl border border-charcoal/10 bg-card p-4 shadow-soft">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-semibold">{order.reference}</span>
            <StatusPill status={order.status} label={ORDER_STATUS_LABELS[order.status]} />
            {order.paymentStatus === "PAID" && <StatusPill status="CONFIRMED" label="Paid" />}
          </div>
          <p className="mt-1.5 text-base font-semibold">{order.customerName}</p>
          <p className="text-sm text-muted-foreground">
            {order.phone} · placed {formatDateTime(order.createdAt)}
          </p>
        </div>
        <div className="text-right">
          <p className="font-serif text-2xl font-medium tabular-nums">{money(order.total)}</p>
          <p className="text-xs text-muted-foreground">{PAYMENT_METHOD_LABELS[order.paymentMethod]}</p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-charcoal/80">
        <span className="inline-flex items-center gap-1.5">
          {order.fulfilment === "DELIVERY" ? <Bike className="h-4 w-4 text-terracotta" /> : <Store className="h-4 w-4 text-terracotta" />}
          {order.fulfilment === "DELIVERY" ? `Delivery${order.zoneName ? ` · ${order.zoneName}` : ""}` : "Pickup"}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="h-4 w-4 text-terracotta" /> {when}
        </span>
      </div>

      <details className="group mt-3 rounded-lg border border-charcoal/10 bg-white/50">
        <summary className="flex cursor-pointer list-none items-center justify-between px-3.5 py-2.5 text-sm font-semibold [&::-webkit-details-marker]:hidden">
          <span>
            {order.items.reduce((n, i) => n + i.quantity, 0)} items — {order.items.map((i) => i.name).slice(0, 2).join(", ")}
            {order.items.length > 2 ? "…" : ""}
          </span>
          <span className="text-terracotta transition-transform group-open:rotate-45">+</span>
        </summary>
        <div className="space-y-3 border-t border-charcoal/10 px-3.5 py-3 text-sm">
          <ul className="space-y-2">
            {order.items.map((item) => {
              const extras = addOnNames(item.addOns);
              return (
                <li key={item.id} className="flex justify-between gap-4">
                  <span>
                    <span className="font-medium">
                      {item.quantity} × {item.name}
                    </span>{" "}
                    <span className="text-muted-foreground">({item.variantName})</span>
                    {extras.length > 0 && <span className="block text-xs text-muted-foreground">+ {extras.join(", ")}</span>}
                    {item.note && <span className="block text-xs italic text-terracotta-deep">Note: {item.note}</span>}
                  </span>
                  <span className="shrink-0 tabular-nums">{money(item.lineTotal)}</span>
                </li>
              );
            })}
          </ul>
          <p className="flex justify-between border-t border-charcoal/10 pt-2 text-muted-foreground">
            <span>
              Subtotal {money(order.subtotal)} + delivery {order.deliveryNote ? `to confirm (${order.deliveryNote})` : money(order.deliveryFee)}
            </span>
            <span className="font-semibold text-charcoal">{money(order.total)}</span>
          </p>
          {order.address && (
            <p className="flex gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-terracotta" /> {order.address}
            </p>
          )}
          {order.notes && <p className="rounded-md bg-saffron-soft/60 px-3 py-2">Customer note: {order.notes}</p>}
          {order.email && <p className="text-muted-foreground">Email: {order.email}</p>}
          {order.paymentRef && <p className="text-muted-foreground">Gateway reference: {order.paymentRef}</p>}
        </div>
      </details>

      {order.deliveryNote && order.status !== "CANCELLED" && (
        <AdminForm
          action={setOrderDeliveryFee.bind(null, order.id)}
          success="Delivery fee added to the order"
          className="mt-3 flex flex-wrap items-end gap-3 rounded-lg border border-saffron/40 bg-saffron-soft/50 px-3 py-2.5"
        >
          <p className="min-w-48 flex-1 text-sm leading-snug">
            <strong className="font-semibold">Delivery fee not set yet.</strong> The customer was told: {order.deliveryNote}. Agree the fee on WhatsApp, then
            enter it here.
          </p>
          <label className="space-y-1">
            <span className="block text-xs font-semibold text-charcoal/80">Delivery fee ({order.currency})</span>
            <Input name="fee" inputMode="decimal" required placeholder="e.g. 2000" aria-label={`Delivery fee for ${order.reference}`} className="h-9 w-32 bg-background" />
          </label>
          <SubmitButton size="sm">Add to total</SubmitButton>
        </AdminForm>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2.5">
        <ActionSelect
          key={`status-${order.status}`}
          label={`Status for ${order.reference}`}
          value={order.status}
          action={setOrderStatus.bind(null, order.id)}
          options={ORDER_STATUSES.map((s) => ({ value: s, label: ORDER_STATUS_LABELS[s] }))}
        />
        <ActionSwitch
          key={`paid-${order.paymentStatus}`}
          label={`Payment received for ${order.reference}`}
          checked={order.paymentStatus === "PAID"}
          action={setOrderPaid.bind(null, order.id)}
          onLabel="Paid"
          offLabel="Not paid"
        />
        <span className="flex-1" />
        <ReceiptLink url={order.receiptUrl} />
        <WhatsAppCustomer phone={order.phone} name={order.customerName} reference={order.reference} brand={brand} />
      </div>
    </article>
  );
}

export function BookingCard({ booking, brand }: { booking: Booking; brand: Brand }) {
  const training = booking.type === "TRAINING";
  const facts = [
    booking.packageTitle,
    !training && booking.serviceKind,
    !training && booking.eventType,
  ].filter(Boolean);

  return (
    <article className="rounded-xl border border-charcoal/10 bg-card p-4 shadow-soft">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-semibold">{booking.reference}</span>
            <StatusPill status={booking.status} label={BOOKING_STATUS_LABELS[booking.status]} />
            {booking.depositPaid && <StatusPill status="CONFIRMED" label="Deposit paid" />}
          </div>
          <p className="mt-1.5 text-base font-semibold">{booking.customerName}</p>
          <p className="text-sm text-muted-foreground">
            {booking.phone} · requested {formatDateTime(booking.createdAt)}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-charcoal px-3 py-1 text-xs font-semibold text-cream">
          {training ? <GraduationCap className="h-3.5 w-3.5" /> : <ChefHat className="h-3.5 w-3.5" />}
          {training ? "Training" : "Catering"}
        </span>
      </div>

      {facts.length > 0 && <p className="mt-3 text-sm font-medium">{facts.join(" · ")}</p>}
      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-charcoal/80">
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="h-4 w-4 text-terracotta" /> {booking.eventDate ? formatDate(booking.eventDate) : "Date to be agreed"}
        </span>
        {booking.guestCount && (
          <span className="inline-flex items-center gap-1.5">
            <Users className="h-4 w-4 text-terracotta" /> {booking.guestCount} {training ? "participant(s)" : "guests"}
          </span>
        )}
        {booking.location && (
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-4 w-4 text-terracotta" /> {booking.location}
          </span>
        )}
      </div>

      <details className="group mt-3 rounded-lg border border-charcoal/10 bg-white/50">
        <summary className="flex cursor-pointer list-none items-center justify-between px-3.5 py-2.5 text-sm font-semibold [&::-webkit-details-marker]:hidden">
          Details & deposit
          <span className="text-terracotta transition-transform group-open:rotate-45">+</span>
        </summary>
        <div className="space-y-3 border-t border-charcoal/10 px-3.5 py-3 text-sm">
          {booking.cuisine && <p><span className="text-muted-foreground">Cuisine:</span> {booking.cuisine}</p>}
          {booking.budget !== null && <p><span className="text-muted-foreground">Estimated budget:</span> {formatMoney(booking.budget, booking.currency)}</p>}
          {booking.email && <p><span className="text-muted-foreground">Email:</span> {booking.email}</p>}
          {booking.message && <p className="rounded-md bg-saffron-soft/60 px-3 py-2">“{booking.message}”</p>}

          <AdminForm action={saveBookingDeposit.bind(null, booking.id)} success="Deposit saved" className="flex flex-wrap items-end gap-3 border-t border-charcoal/10 pt-3">
            <label className="space-y-1">
              <span className="block text-xs font-semibold text-charcoal/80">Deposit amount ({booking.currency})</span>
              <Input name="depositAmount" inputMode="decimal" defaultValue={toMajorInput(booking.depositAmount)} placeholder="0" className="h-9 w-36" />
            </label>
            <label className="flex h-9 items-center gap-2 text-sm font-medium">
              <input type="checkbox" name="depositPaid" defaultChecked={booking.depositPaid} className="h-4 w-4 accent-whatsapp" />
              Deposit received
            </label>
            <SubmitButton size="sm" variant="outline">Save deposit</SubmitButton>
          </AdminForm>
        </div>
      </details>

      <div className="mt-3 flex flex-wrap items-center gap-2.5">
        <ActionSelect
          key={`status-${booking.status}`}
          label={`Status for ${booking.reference}`}
          value={booking.status}
          action={setBookingStatus.bind(null, booking.id)}
          options={BOOKING_STATUSES.map((s) => ({ value: s, label: BOOKING_STATUS_LABELS[s] }))}
        />
        <span className="flex-1" />
        <ReceiptLink url={booking.receiptUrl} />
        <WhatsAppCustomer phone={booking.phone} name={booking.customerName} reference={booking.reference} brand={brand} />
      </div>
    </article>
  );
}
