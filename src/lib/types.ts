import type { DishStatusValue } from "@/lib/constants";

export type MenuOption = { id: string; name: string; price: number };

export type MenuDish = {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string | null;
  leadTime: string | null;
  dietaryTags: string[];
  status: DishStatusValue;
  featured: boolean;
  dailySpecial: boolean;
  categoryId: string;
  variants: MenuOption[];
  addOns: MenuOption[];
};

export type MenuCategory = { id: string; name: string; slug: string };

export type ActionResult<T = null> = { ok: true; data: T } | { ok: false; error: string };
