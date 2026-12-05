import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { CURRENCIES } from "@/lib/money";
import { saveDish } from "@/actions/admin";
import { DishForm } from "@/components/admin/dish-form";
import { PageHeader } from "@/components/admin/page-header";

export const metadata: Metadata = { title: "Add a dish" };

export default async function NewDishPage() {
  const [settings, categories] = await Promise.all([
    getSettings(),
    prisma.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
  ]);
  if (categories.length === 0) redirect("/admin/dishes");

  return (
    <>
      <PageHeader title="Add a dish" back={{ href: "/admin/dishes", label: "Menu" }} />
      <DishForm
        isNew
        action={saveDish.bind(null, null)}
        categories={categories}
        uploadsEnabled
        currencySymbol={CURRENCIES[settings.currency].symbol}
        values={{
          name: "",
          description: "",
          image: null,
          categoryId: "",
          leadTime: null,
          status: "AVAILABLE",
          dietaryTags: [],
          featured: false,
          dailySpecial: false,
          active: true,
          sortOrder: 0,
          variants: [],
          addOns: [],
        }}
      />
    </>
  );
}
