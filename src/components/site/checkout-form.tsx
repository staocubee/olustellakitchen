"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Banknote, Bike, CreditCard, Landmark, Loader2, MessageCircle, ShoppingBag, Store } from "lucide-react";
import { toast } from "sonner";
import { createOrder } from "@/actions/orders";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { CartLine } from "@/components/site/cart-sheet";
import { useMoney, useSite } from "@/components/site/site-provider";
import { useHydrated } from "@/hooks/use-hydrated";
import { cartSubtotal, useCart } from "@/store/cart";
import type { PaymentMethodValue } from "@/lib/constants";
import { cn } from "@/lib/utils";

type Zone = { id: string; name: string; fee: number; feeNote: string | null };
type Fulfilment = "DELIVERY" | "PICKUP";

const DETAILS_KEY = "olustella-customer";

function ChoiceCard({
  selected,
  onSelect,
  icon,
  title,
  text,
}: {
  selected: boolean;
  onSelect: () => void;
  icon: React.ReactNode;
  title: string;
  text?: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        "flex w-full items-start gap-3 rounded-xl border p-4 text-left transition-colors",
        selected ? "border-terracotta bg-terracotta-soft/40 ring-1 ring-terracotta" : "border-charcoal/15 bg-white/60 hover:border-charcoal/40",
      )}
    >
      <span
        className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-full [&_svg]:size-4",
          selected ? "bg-terracotta text-white" : "bg-cream-deep text-charcoal",
        )}
      >
        {icon}
      </span>
      <span>
        <span className="block text-sm font-semibold">{title}</span>
        {text && <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{text}</span>}
      </span>
    </button>
  );
}

export function CheckoutForm({ zones }: { zones: Zone[] }) {
  const site = useSite();
  const money = useMoney();
  const router = useRouter();
  const hydrated = useHydrated();
  const items = useCart((s) => s.items);
  const clear = useCart((s) => s.clear);
  const [pending, startTransition] = useTransition();
  const [placed, setPlaced] = useState(false);

  type Method = { value: PaymentMethodValue; title: string; text: string; icon: React.ReactNode };
  const methods = (
    [
      site.bankTransferEnabled && {
        value: "BANK_TRANSFER",
        title: "Bank transfer",
        text: "We'll show you the account details next. Send your receipt on WhatsApp.",
        icon: <Landmark />,
      },
      site.payOnDeliveryEnabled && {
        value: "PAY_ON_DELIVERY",
        title: "Pay on delivery / pickup",
        text: "Pay when your order arrives or when you collect it.",
        icon: <Banknote />,
      },
      site.onlinePaymentEnabled && {
        value: "ONLINE",
        title: "Pay online with card",
        text: "Secure card payment — you'll be taken to the payment page.",
        icon: <CreditCard />,
      },
    ] as (Method | false)[]
  ).filter((m): m is Method => Boolean(m));

  const [fulfilment, setFulfilment] = useState<Fulfilment>(site.deliveryEnabled ? "DELIVERY" : "PICKUP");
  const [zoneId, setZoneId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [deliveryDate, setDeliveryDate] = useState("");
  const [deliveryTime, setDeliveryTime] = useState("");
  const [notes, setNotes] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodValue | "">(methods[0]?.value ?? "");
  const [today, setToday] = useState("");

  // Remember returning customers' details on this device.
  useEffect(() => {
    const now = new Date();
    setToday(
      `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`,
    );
    try {
      const saved = JSON.parse(localStorage.getItem(DETAILS_KEY) ?? "null");
      if (saved && typeof saved === "object") {
        if (typeof saved.customerName === "string") setCustomerName(saved.customerName);
        if (typeof saved.phone === "string") setPhone(saved.phone);
        if (typeof saved.email === "string") setEmail(saved.email);
        if (typeof saved.address === "string") setAddress(saved.address);
      }
    } catch {
      /* ignore unreadable storage */
    }
  }, []);

  const list = hydrated ? items : [];
  const subtotal = cartSubtotal(list);
  const zone = zones.find((z) => z.id === zoneId);
  // An area with a fee note is quoted on WhatsApp, so nothing is added to the total here.
  const quoted = fulfilment === "DELIVERY" && Boolean(zone?.feeNote);
  const deliveryFee = fulfilment === "DELIVERY" && !quoted ? (zone?.fee ?? 0) : 0;
  const total = subtotal + deliveryFee;
  const needsZone = fulfilment === "DELIVERY" && zones.length > 0;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (list.length === 0) return;
    if (needsZone && !zoneId) return void toast.error("Choose your delivery area.");
    if (!paymentMethod) return void toast.error("Choose how you'd like to pay.");
    if (paymentMethod === "ONLINE" && !email.trim()) return void toast.error("Add your email to pay online.");

    startTransition(async () => {
      const result = await createOrder({
        items: list.map((i) => ({
          dishId: i.dishId,
          variantId: i.variant.id,
          addOnIds: i.addOns.map((a) => a.id),
          quantity: i.quantity,
          note: i.note,
        })),
        fulfilment,
        zoneId: needsZone ? zoneId : undefined,
        customerName,
        phone,
        email,
        address: fulfilment === "DELIVERY" ? address : undefined,
        deliveryDate,
        deliveryTime,
        notes,
        paymentMethod,
      });

      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      try {
        localStorage.setItem(DETAILS_KEY, JSON.stringify({ customerName, phone, email, address }));
      } catch {
        /* storage full or blocked — not important */
      }
      setPlaced(true);
      clear();
      // Card payers pay first; everyone else goes straight to WhatsApp.
      router.push(`/order/${result.data.orderId}${paymentMethod === "ONLINE" ? "" : "?wa=1"}`);
    });
  }

  if (placed) {
    return (
      <div className="flex flex-col items-center gap-4 py-24 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-terracotta" />
        <p className="font-serif text-2xl">Order saved — opening your confirmation…</p>
      </div>
    );
  }

  if (hydrated && list.length === 0) {
    return (
      <div className="mt-10 flex flex-col items-center gap-4 rounded-2xl border border-dashed border-charcoal/20 px-6 py-20 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-cream-deep">
          <ShoppingBag className="h-7 w-7 text-terracotta" strokeWidth={1.5} />
        </div>
        <p className="font-serif text-2xl">Your basket is empty</p>
        <p className="text-sm text-muted-foreground">Add something delicious first, then come back to check out.</p>
        <Button asChild variant="terracotta">
          <Link href="/menu">Browse the menu</Link>
        </Button>
      </div>
    );
  }

  const both = site.deliveryEnabled && site.pickupEnabled;

  return (
    <form onSubmit={submit} className="mt-8 grid gap-8 lg:grid-cols-[1fr_400px] lg:items-start lg:gap-12">
      <div className="space-y-9">
        {/* 1 — Fulfilment */}
        <section>
          <h2 className="text-2xl font-medium">1. Delivery or pickup?</h2>
          {both ? (
            <div role="radiogroup" aria-label="Delivery or pickup" className="mt-4 grid gap-3 sm:grid-cols-2">
              <ChoiceCard selected={fulfilment === "DELIVERY"} onSelect={() => setFulfilment("DELIVERY")} icon={<Bike />} title="Delivery" text="We bring it to your door." />
              <ChoiceCard
                selected={fulfilment === "PICKUP"}
                onSelect={() => setFulfilment("PICKUP")}
                icon={<Store />}
                title="Pickup"
                text={site.pickupAddress ?? "Collect from our kitchen."}
              />
            </div>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">
              {fulfilment === "DELIVERY"
                ? "We deliver to your door."
                : `Pickup only${site.pickupAddress ? ` — ${site.pickupAddress}` : ""}.`}
            </p>
          )}

          {fulfilment === "DELIVERY" && (
            <div className="mt-5 grid gap-4">
              {zones.length > 0 && (
                <Field label="Delivery area" htmlFor="zone" hint={quoted ? "We confirm the exact delivery fee for your address on WhatsApp before you pay." : "The delivery fee depends on your area."}>
                  <Select id="zone" value={zoneId} onChange={(e) => setZoneId(e.target.value)} required>
                    <option value="">Choose your area…</option>
                    {zones.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.name} — {z.feeNote ?? (z.fee === 0 ? "Free" : money(z.fee))}
                      </option>
                    ))}
                  </Select>
                </Field>
              )}
              <Field label="Delivery address" htmlFor="address">
                <Textarea
                  id="address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="House number, street, estate, nearest landmark"
                  autoComplete="street-address"
                  required
                  minLength={5}
                  maxLength={300}
                  className="min-h-[76px]"
                />
              </Field>
            </div>
          )}

          <div className="mt-4 grid grid-cols-2 gap-4">
            <Field label="Preferred date" htmlFor="date" hint="Leave blank for as soon as possible.">
              <Input id="date" type="date" min={today || undefined} value={deliveryDate} onChange={(e) => setDeliveryDate(e.target.value)} />
            </Field>
            <Field label="Preferred time" htmlFor="time">
              <Input id="time" type="time" value={deliveryTime} onChange={(e) => setDeliveryTime(e.target.value)} />
            </Field>
          </div>
        </section>

        {/* 2 — Details */}
        <section>
          <h2 className="text-2xl font-medium">2. Your details</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Full name" htmlFor="name">
              <Input id="name" value={customerName} onChange={(e) => setCustomerName(e.target.value)} autoComplete="name" required minLength={2} maxLength={80} />
            </Field>
            <Field label="Phone / WhatsApp number" htmlFor="phone">
              <Input id="phone" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" placeholder="0803 123 4567" required />
            </Field>
            <Field
              label={paymentMethod === "ONLINE" ? "Email" : "Email (optional)"}
              htmlFor="email"
              className="sm:col-span-2"
            >
              <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required={paymentMethod === "ONLINE"} />
            </Field>
            <Field label="Anything else we should know? (optional)" htmlFor="notes" className="sm:col-span-2">
              <Textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={600} placeholder="Allergies, gate code, who to call on arrival…" className="min-h-[76px]" />
            </Field>
          </div>
        </section>

        {/* 3 — Payment */}
        <section>
          <h2 className="text-2xl font-medium">3. How would you like to pay?</h2>
          {methods.length === 0 ? (
            <p className="mt-3 rounded-lg bg-saffron-soft/60 px-4 py-3 text-sm">
              Online ordering is paused right now. Please message us on WhatsApp to order.
            </p>
          ) : (
            <div role="radiogroup" aria-label="Payment method" className="mt-4 grid gap-3">
              {methods.map((m) => (
                <ChoiceCard key={m.value} selected={paymentMethod === m.value} onSelect={() => setPaymentMethod(m.value)} icon={m.icon} title={m.title} text={m.text} />
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Summary */}
      <aside className="rounded-2xl border border-charcoal/10 bg-card p-5 shadow-soft lg:sticky lg:top-24">
        <h2 className="text-2xl font-medium">Your order</h2>
        <ul className="mt-2 divide-y divide-charcoal/10">
          {list.map((item) => (
            <CartLine key={item.key} item={item} />
          ))}
        </ul>
        <dl className="space-y-2 border-t border-charcoal/10 pt-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Subtotal</dt>
            <dd className="font-medium tabular-nums">{money(subtotal)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">{fulfilment === "DELIVERY" ? `Delivery${zone ? ` · ${zone.name}` : ""}` : "Pickup"}</dt>
            <dd className="font-medium tabular-nums">
              {fulfilment === "PICKUP" ? "Free" : needsZone && !zone ? "Choose area" : quoted ? zone?.feeNote : deliveryFee === 0 ? "Free" : money(deliveryFee)}
            </dd>
          </div>
          <div className="flex items-baseline justify-between border-t border-charcoal/10 pt-3">
            <dt className="font-semibold">{quoted ? "Total before delivery" : "Total"}</dt>
            <dd className="font-serif text-3xl font-medium tabular-nums">{money(total)}</dd>
          </div>
          {quoted && <p className="text-xs leading-relaxed text-muted-foreground">The delivery fee is added once we confirm it with you on WhatsApp.</p>}
        </dl>
        <Button
          type="submit"
          variant={paymentMethod === "ONLINE" ? "terracotta" : "whatsapp"}
          size="lg"
          className="mt-5 w-full"
          disabled={pending || !hydrated || methods.length === 0}
        >
          {pending ? (
            <>
              <Loader2 className="animate-spin" /> Saving your order…
            </>
          ) : paymentMethod === "ONLINE" ? (
            <>
              <CreditCard /> Place order & pay
            </>
          ) : (
            <>
              <MessageCircle /> Place order on WhatsApp
            </>
          )}
        </Button>
        <p className="mt-3 text-center text-xs leading-relaxed text-muted-foreground">
          {paymentMethod === "ONLINE"
            ? "Your order is saved, then you'll pay securely by card."
            : "Your order is saved, then WhatsApp opens with everything filled in — just press send."}
        </p>
      </aside>
    </form>
  );
}
