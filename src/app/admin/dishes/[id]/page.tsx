import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { CURRENCIES } from "@/lib/money";
import { dishInclude } from "@/lib/queries";
import { deleteDish, saveDish } from "@/actions/admin";
import { DeleteButton } from "@/components/admin/controls";
import { DishForm } from "@/components/admin/dish-form";
import { PageHeader } from "@/components/admin/page-header";

export const metadata: Metadata = { title: "Edit dish" };

export default async function EditDishPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [settings, dish, categories] = await Promise.all([
    getSettings(),
    prisma.dish.findUnique({ where: { id }, include: dishInclude }),
    prisma.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
  ]);
  if (!dish) notFound();

  return (
    <>
      <PageHeader title={dish.name} back={{ href: "/admin/dishes", label: "Menu" }}>
        <DeleteButton
          label="Delete dish"
          confirm={`Delete “${dish.name}” from the menu? Past orders are kept.`}
          action={deleteDish.bind(null, dish.id)}
          redirectTo="/admin/dishes"
        />
      </PageHeader>
      <DishForm
        isNew={false}
        action={saveDish.bind(null, dish.id)}
        categories={categories}
        uploadsEnabled
        currencySymbol={CURRENCIES[settings.currency].symbol}
        values={{
          name: dish.name,
          description: dish.description,
          image: dish.image,
          categoryId: dish.categoryId,
          leadTime: dish.leadTime,
          status: dish.status,
          dietaryTags: dish.dietaryTags,
          featured: dish.featured,
          dailySpecial: dish.dailySpecial,
          active: dish.active,
          sortOrder: dish.sortOrder,
          variants: dish.variants.map((v) => ({ id: v.id, name: v.name, price: v.price })),
          addOns: dish.addOns.map((a) => ({ id: a.id, name: a.name, price: a.price })),
        }}
      />
    </>
  );
}
