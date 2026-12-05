"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { MenuOption } from "@/lib/types";

export type CartItem = {
  /** dish + portion + add-ons — two lines with the same key are merged. */
  key: string;
  dishId: string;
  name: string;
  image: string | null;
  variant: MenuOption;
  addOns: MenuOption[];
  quantity: number;
  note: string;
};

type CartState = {
  items: CartItem[];
  isOpen: boolean;
  open: () => void;
  close: () => void;
  setOpen: (open: boolean) => void;
  add: (item: Omit<CartItem, "key">) => void;
  setQuantity: (key: string, quantity: number) => void;
  setNote: (key: string, note: string) => void;
  remove: (key: string) => void;
  clear: () => void;
};

export function cartKey(dishId: string, variantId: string, addOnIds: string[]) {
  return [dishId, variantId, ...[...addOnIds].sort()].join("|");
}

export function unitPrice(item: Pick<CartItem, "variant" | "addOns">) {
  return item.variant.price + item.addOns.reduce((sum, a) => sum + a.price, 0);
}

export function cartSubtotal(items: CartItem[]) {
  return items.reduce((sum, item) => sum + unitPrice(item) * item.quantity, 0);
}

export function cartCount(items: CartItem[]) {
  return items.reduce((sum, item) => sum + item.quantity, 0);
}

const MAX_QTY = 200;

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      isOpen: false,
      open: () => set({ isOpen: true }),
      close: () => set({ isOpen: false }),
      setOpen: (isOpen) => set({ isOpen }),
      add: (incoming) =>
        set((state) => {
          const key = cartKey(
            incoming.dishId,
            incoming.variant.id,
            incoming.addOns.map((a) => a.id),
          );
          const existing = state.items.find((i) => i.key === key);
          if (existing) {
            return {
              items: state.items.map((i) =>
                i.key === key
                  ? {
                      ...i,
                      quantity: Math.min(MAX_QTY, i.quantity + incoming.quantity),
                      note: incoming.note || i.note,
                    }
                  : i,
              ),
            };
          }
          return { items: [...state.items, { ...incoming, key }] };
        }),
      setQuantity: (key, quantity) =>
        set((state) => ({
          items:
            quantity <= 0
              ? state.items.filter((i) => i.key !== key)
              : state.items.map((i) => (i.key === key ? { ...i, quantity: Math.min(MAX_QTY, quantity) } : i)),
        })),
      setNote: (key, note) =>
        set((state) => ({ items: state.items.map((i) => (i.key === key ? { ...i, note } : i)) })),
      remove: (key) => set((state) => ({ items: state.items.filter((i) => i.key !== key) })),
      clear: () => set({ items: [] }),
    }),
    {
      name: "olustella-cart",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // Only the basket itself is persisted — not whether the drawer is open.
      partialize: (state) => ({ items: state.items }),
    },
  ),
);
