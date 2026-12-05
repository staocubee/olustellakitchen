"use client";

import Link from "next/link";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { SmartImage } from "@/components/smart-image";
import { useMoney } from "@/components/site/site-provider";
import { useHydrated } from "@/hooks/use-hydrated";
import { cartSubtotal, unitPrice, useCart, type CartItem } from "@/store/cart";

export function QuantityStepper({
  value,
  onChange,
  min = 0,
  size = "md",
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  size?: "sm" | "md";
}) {
  const btn =
    size === "sm"
      ? "flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-charcoal hover:text-cream disabled:opacity-30"
      : "flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-charcoal hover:text-cream disabled:opacity-30";
  return (
    <div className="inline-flex items-center rounded-full border border-charcoal/15 bg-white/70">
      <button type="button" className={btn} onClick={() => onChange(value - 1)} disabled={value <= min} aria-label="Decrease quantity">
        <Minus className="h-3.5 w-3.5" />
      </button>
      <span className="min-w-7 text-center text-sm font-semibold tabular-nums" aria-live="polite">
        {value}
      </span>
      <button type="button" className={btn} onClick={() => onChange(value + 1)} aria-label="Increase quantity">
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function CartLine({ item, editableNote = true }: { item: CartItem; editableNote?: boolean }) {
  const money = useMoney();
  const setQuantity = useCart((s) => s.setQuantity);
  const setNote = useCart((s) => s.setNote);
  const remove = useCart((s) => s.remove);

  return (
    <li className="flex gap-3 py-4">
      <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-cream-deep">
        <SmartImage src={item.image} alt={item.name} sizes="64px" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-serif text-base font-medium leading-snug">{item.name}</p>
            <p className="text-xs text-muted-foreground">
              {item.variant.name}
              {item.addOns.length > 0 && ` · + ${item.addOns.map((a) => a.name).join(", ")}`}
            </p>
          </div>
          <p className="shrink-0 text-sm font-semibold tabular-nums">{money(unitPrice(item) * item.quantity)}</p>
        </div>
        {editableNote && (
          <input
            value={item.note}
            onChange={(e) => setNote(item.key, e.target.value.slice(0, 300))}
            placeholder="Spice level, allergies, notes…"
            aria-label={`Note for ${item.name}`}
            className="mt-2 w-full border-0 border-b border-dashed border-charcoal/20 bg-transparent px-0 py-1 text-xs text-charcoal placeholder:text-muted-foreground/70 focus:border-terracotta focus:outline-none"
          />
        )}
        <div className="mt-2 flex items-center justify-between">
          <QuantityStepper size="sm" value={item.quantity} onChange={(q) => setQuantity(item.key, q)} />
          <button
            type="button"
            onClick={() => remove(item.key)}
            className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition hover:bg-red-50 hover:text-red-600"
            aria-label={`Remove ${item.name}`}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </li>
  );
}

export function CartSheet() {
  const hydrated = useHydrated();
  const money = useMoney();
  const items = useCart((s) => s.items);
  const isOpen = useCart((s) => s.isOpen);
  const setOpen = useCart((s) => s.setOpen);
  const close = useCart((s) => s.close);

  const list = hydrated ? items : [];
  const subtotal = cartSubtotal(list);

  return (
    <Sheet open={isOpen} onOpenChange={setOpen}>
      <SheetContent side="right" className="p-0">
        <div className="border-b border-charcoal/10 px-5 py-4">
          <SheetTitle>Your basket</SheetTitle>
          <SheetDescription>
            {list.length === 0 ? "Nothing here yet." : "Review your order, then check out on WhatsApp."}
          </SheetDescription>
        </div>

        {list.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-cream-deep">
              <ShoppingBag className="h-7 w-7 text-terracotta" strokeWidth={1.5} />
            </div>
            <p className="font-serif text-xl">Your basket is empty</p>
            <p className="text-sm text-muted-foreground">Add a dish or two and it will show up here.</p>
            <Button asChild variant="terracotta" onClick={close}>
              <Link href="/menu">Browse the menu</Link>
            </Button>
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y divide-charcoal/10 overflow-y-auto px-5">
              {list.map((item) => (
                <CartLine key={item.key} item={item} />
              ))}
            </ul>
            <div className="pb-safe space-y-3 border-t border-charcoal/10 bg-card px-5 pt-4">
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-muted-foreground">Subtotal</span>
                <span className="font-serif text-2xl font-medium tabular-nums">{money(subtotal)}</span>
              </div>
              <p className="text-xs text-muted-foreground">Delivery is calculated at checkout.</p>
              <Button asChild variant="terracotta" size="lg" className="w-full" onClick={close}>
                <Link href="/checkout">Checkout</Link>
              </Button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
