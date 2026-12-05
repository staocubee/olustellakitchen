import type { Dish, DishAddOn, DishVariant } from "@prisma/client";
import { prisma } from "@/lib/db";
import type { MenuCategory, MenuDish } from "@/lib/types";

type DishWithOptions = Dish & { variants: DishVariant[]; addOns: DishAddOn[] };

/** Strips a dish down to the plain, serialisable shape client components need. */
export function toMenuDish(d: DishWithOptions): MenuDish {
  return {
    id: d.id,
    name: d.name,
    slug: d.slug,
    description: d.description,
    image: d.image,
    leadTime: d.leadTime,
    dietaryTags: d.dietaryTags,
    status: d.status,
    featured: d.featured,
    dailySpecial: d.dailySpecial,
    categoryId: d.categoryId,
    variants: d.variants.map((v) => ({ id: v.id, name: v.name, price: v.price })),
    addOns: d.addOns.map((a) => ({ id: a.id, name: a.name, price: a.price })),
  };
}

export const dishInclude = {
  variants: { orderBy: [{ sortOrder: "asc" as const }, { price: "asc" as const }] },
  addOns: { orderBy: [{ sortOrder: "asc" as const }, { name: "asc" as const }] },
};

export async function getMenu(): Promise<{ categories: MenuCategory[]; dishes: MenuDish[] }> {
  const [categories, dishes] = await Promise.all([
    prisma.category.findMany({
      where: { active: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, slug: true },
    }),
    prisma.dish.findMany({
      where: { active: true, category: { active: true } },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: dishInclude,
    }),
  ]);
  return { categories, dishes: dishes.map(toMenuDish) };
}

/** Dishes for the home page: today's specials first, then featured. */
export async function getHighlights() {
  const dishes = await prisma.dish.findMany({
    where: { active: true, category: { active: true }, OR: [{ featured: true }, { dailySpecial: true }] },
    orderBy: [{ dailySpecial: "desc" }, { sortOrder: "asc" }, { name: "asc" }],
    include: dishInclude,
    take: 12,
  });
  const all = dishes.map(toMenuDish);
  return {
    specials: all.filter((d) => d.dailySpecial),
    featured: all.filter((d) => d.featured && !d.dailySpecial),
  };
}
