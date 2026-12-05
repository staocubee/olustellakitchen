"use client";

import { useState } from "react";
import { Check, Clock, Flame, Plus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { SmartImage } from "@/components/smart-image";
import { QuantityStepper } from "@/components/site/cart-sheet";
import { useMoney } from "@/components/site/site-provider";
import { useCart } from "@/store/cart";
import { DISH_STATUS_LABELS } from "@/lib/constants";
import type { MenuDish } from "@/lib/types";
import { cn } from "@/lib/utils";

function StatusBadge({ status }: { status: MenuDish["status"] }) {
  if (status === "AVAILABLE") return <Badge variant="success">{DISH_STATUS_LABELS.AVAILABLE}</Badge>;
  if (status === "PREORDER") return <Badge variant="saffron">{DISH_STATUS_LABELS.PREORDER}</Badge>;
  return <Badge variant="muted">{DISH_STATUS_LABELS.SOLD_OUT}</Badge>;
}

export function DishCard({ dish, priority }: { dish: MenuDish; priority?: boolean }) {
  const money = useMoney();
  const [open, setOpen] = useState(false);
  const soldOut = dish.status === "SOLD_OUT";
  const fromPrice = dish.variants.length ? Math.min(...dish.variants.map((v) => v.price)) : null;
  const orderable = !soldOut && fromPrice !== null;

  return (
    <>
      <article className="group flex flex-col overflow-hidden rounded-xl border border-charcoal/10 bg-card shadow-soft transition-shadow hover:shadow-lift">
        <button
          type="button"
          onClick={() => orderable && setOpen(true)}
          disabled={!orderable}
          className="relative block aspect-[4/3] w-full overflow-hidden bg-cream-deep text-left"
          aria-label={orderable ? `Choose options for ${dish.name}` : `${dish.name} — sold out`}
        >
          <SmartImage
            src={dish.image}
            alt={dish.name}
            priority={priority}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className={cn("transition-transform duration-500 group-hover:scale-[1.04]", soldOut && "opacity-60 grayscale")}
          />
          <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
            <StatusBadge status={dish.status} />
            {dish.dailySpecial && (
              <Badge variant="terracotta">
                <Flame /> Today&apos;s special
              </Badge>
            )}
          </div>
        </button>

        <div className="flex flex-1 flex-col p-4">
          <h3 className="font-serif text-xl font-medium leading-snug">{dish.name}</h3>
          {dish.description && (
            <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-muted-foreground">{dish.description}</p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {dish.leadTime && (
              <Badge variant="outline">
                <Clock /> {dish.leadTime}
              </Badge>
            )}
            {dish.dietaryTags.slice(0, 3).map((tag) => (
              <Badge key={tag} variant="soft">
                {tag}
              </Badge>
            ))}
          </div>

          {dish.variants.length > 1 && (
            <p className="mt-3 text-xs text-muted-foreground">{dish.variants.map((v) => v.name).join(" · ")}</p>
          )}

          <div className="mt-auto flex items-end justify-between gap-3 pt-4">
            <div>
              {fromPrice !== null && (
                <>
                  {dish.variants.length > 1 && (
                    <span className="block text-[0.68rem] font-semibold uppercase tracking-wider text-muted-foreground">
                      from
                    </span>
                  )}
                  <span className="font-serif text-2xl font-medium tabular-nums">{money(fromPrice)}</span>
                </>
              )}
            </div>
            <Button
              variant={soldOut ? "secondary" : "terracotta"}
              size="sm"
              disabled={!orderable}
              onClick={() => setOpen(true)}
            >
              {soldOut ? (
                "Sold out"
              ) : (
                <>
                  <Plus /> {dish.status === "PREORDER" ? "Pre-order" : "Add"}
                </>
              )}
            </Button>
          </div>
        </div>
      </article>

      {orderable && <DishOptions dish={dish} open={open} onOpenChange={setOpen} />}
    </>
  );
}

function DishOptions({
  dish,
  open,
  onOpenChange,
}: {
  dish: MenuDish;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const money = useMoney();
  const add = useCart((s) => s.add);
  const openCart = useCart((s) => s.open);

  const [variantId, setVariantId] = useState(dish.variants[0]?.id ?? "");
  const [addOnIds, setAddOnIds] = useState<string[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState("");

  const variant = dish.variants.find((v) => v.id === variantId) ?? dish.variants[0];
  const addOns = dish.addOns.filter((a) => addOnIds.includes(a.id));
  const total = ((variant?.price ?? 0) + addOns.reduce((sum, a) => sum + a.price, 0)) * quantity;

  function toggleAddOn(id: string) {
    setAddOnIds((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]));
  }

  function handleAdd() {
    if (!variant) return;
    add({ dishId: dish.id, name: dish.name, image: dish.image, variant, addOns, quantity, note: note.trim() });
    onOpenChange(false);
    setQuantity(1);
    setAddOnIds([]);
    setNote("");
    toast.success(`${dish.name} added`, {
      description: `${quantity} × ${variant.name}`,
      action: { label: "View basket", onClick: openCart },
    });
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="p-0">
        <div className="overflow-y-auto">
          <div className="relative aspect-[16/9] w-full bg-cream-deep sm:aspect-[2/1]">
            <SmartImage src={dish.image} alt={dish.name} sizes="(max-width: 640px) 100vw, 576px" />
          </div>

          <div className="space-y-6 p-5">
            <div>
              <SheetTitle>{dish.name}</SheetTitle>
              <SheetDescription className="mt-1.5 leading-relaxed">
                {dish.description || "Choose your portion and extras."}
              </SheetDescription>
              {dish.status === "PREORDER" && (
                <p className="mt-3 rounded-lg bg-saffron-soft/70 px-3 py-2 text-xs font-medium text-charcoal">
                  Pre-order only{dish.leadTime ? ` — please allow ${dish.leadTime}.` : "."}
                </p>
              )}
            </div>

            <fieldset>
              <legend className="eyebrow mb-2.5">Portion size</legend>
              <div className="space-y-2">
                {dish.variants.map((v) => {
                  const selected = v.id === variant?.id;
                  return (
                    <label
                      key={v.id}
                      className={cn(
                        "flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-4 py-3 transition-colors",
                        selected ? "border-terracotta bg-terracotta-soft/40" : "border-charcoal/15 bg-white/60 hover:border-charcoal/40",
                      )}
                    >
                      <span className="flex items-center gap-3">
                        <input
                          type="radio"
                          name={`variant-${dish.id}`}
                          value={v.id}
                          checked={selected}
                          onChange={() => setVariantId(v.id)}
                          className="h-4 w-4 accent-terracotta"
                        />
                        <span className="text-sm font-medium">{v.name}</span>
                      </span>
                      <span className="text-sm font-semibold tabular-nums">{money(v.price)}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {dish.addOns.length > 0 && (
              <fieldset>
                <legend className="eyebrow mb-2.5">Extras</legend>
                <div className="space-y-2">
                  {dish.addOns.map((a) => {
                    const selected = addOnIds.includes(a.id);
                    return (
                      <label
                        key={a.id}
                        className={cn(
                          "flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-4 py-3 transition-colors",
                          selected ? "border-terracotta bg-terracotta-soft/40" : "border-charcoal/15 bg-white/60 hover:border-charcoal/40",
                        )}
                      >
                        <span className="flex items-center gap-3">
                          <span
                            className={cn(
                              "flex h-5 w-5 items-center justify-center rounded border",
                              selected ? "border-terracotta bg-terracotta text-white" : "border-charcoal/30 bg-white",
                            )}
                          >
                            {selected && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                          </span>
                          <input type="checkbox" checked={selected} onChange={() => toggleAddOn(a.id)} className="sr-only" />
                          <span className="text-sm font-medium">{a.name}</span>
                        </span>
                        <span className="text-sm font-semibold tabular-nums">+ {money(a.price)}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            )}

            <div>
              <label htmlFor={`note-${dish.id}`} className="eyebrow mb-2.5 block">
                Special requests
              </label>
              <Textarea
                id={`note-${dish.id}`}
                value={note}
                onChange={(e) => setNote(e.target.value.slice(0, 300))}
                placeholder="Spice level, allergies, no onions…"
                className="min-h-[72px]"
              />
            </div>
          </div>
        </div>

        <div className="pb-safe flex items-center gap-3 border-t border-charcoal/10 bg-card px-5 pt-4">
          <QuantityStepper value={quantity} min={1} onChange={(q) => setQuantity(Math.max(1, Math.min(200, q)))} />
          <Button variant="terracotta" size="lg" className="flex-1" onClick={handleAdd}>
            Add · {money(total)}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
