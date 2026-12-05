import type { Metadata } from "next";
import Link from "next/link";
import { Pencil, Plus } from "lucide-react";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { formatMoney } from "@/lib/money";
import { DISH_STATUSES, DISH_STATUS_LABELS } from "@/lib/constants";
import { deleteCategory, deleteDish, saveCategory, setDishInStock, setDishStatus } from "@/actions/admin";
import { ActionSelect, ActionSwitch, AdminForm, DeleteButton, SubmitButton } from "@/components/admin/controls";
import { PageHeader, Panel } from "@/components/admin/page-header";
import { SmartImage } from "@/components/smart-image";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const metadata: Metadata = { title: "Menu" };

export default async function DishesPage() {
  const [settings, categories] = await Promise.all([
    getSettings(),
    prisma.category.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: {
        dishes: {
          orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
          include: { variants: { orderBy: { price: "asc" } } },
        },
      },
    }),
  ]);
  const dishCount = categories.reduce((n, c) => n + c.dishes.length, 0);

  return (
    <>
      <PageHeader title="Menu" description="Add dishes, set prices and mark things sold out with one tap.">
        <Button asChild variant="terracotta" disabled={categories.length === 0}>
          <Link href="/admin/dishes/new"><Plus /> Add a dish</Link>
        </Button>
      </PageHeader>

      {categories.length === 0 && (
        <p className="mb-6 rounded-xl border border-saffron/40 bg-saffron-soft/60 px-4 py-3 text-sm font-medium">
          Start by adding a category below (for example “Main Dishes”), then add your dishes.
        </p>
      )}

      <div className="space-y-8">
        {categories.map((category) => (
          <section key={category.id}>
            <div className="mb-3 flex items-baseline justify-between border-b border-charcoal/10 pb-2">
              <h2 className="text-2xl font-medium">
                {category.name}
                {!category.active && <Badge variant="muted" className="ml-2 align-middle">Hidden</Badge>}
              </h2>
              <span className="text-xs text-muted-foreground">{category.dishes.length} dishes</span>
            </div>
            {category.dishes.length === 0 ? (
              <p className="text-sm text-muted-foreground">No dishes in this category yet.</p>
            ) : (
              <ul className="space-y-2.5">
                {category.dishes.map((dish) => (
                  <li key={dish.id} className="flex flex-col gap-3 rounded-xl border border-charcoal/10 bg-card p-3 shadow-soft sm:flex-row sm:items-center">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-cream-deep">
                        <SmartImage src={dish.image} alt={dish.name} sizes="64px" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{dish.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {dish.variants.length > 0
                            ? `${dish.variants.length > 1 ? "from " : ""}${formatMoney(dish.variants[0].price, settings.currency)} · ${dish.variants.length} portion${dish.variants.length === 1 ? "" : "s"}`
                            : "No price set"}
                        </p>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {!dish.active && <Badge variant="muted">Hidden</Badge>}
                          {dish.featured && <Badge variant="soft">Featured</Badge>}
                          {dish.dailySpecial && <Badge variant="terracotta">Today&apos;s special</Badge>}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5 sm:justify-end">
                      <ActionSwitch
                        key={`stock-${dish.status}`}
                        label={`${dish.name} in stock`}
                        checked={dish.status !== "SOLD_OUT"}
                        action={setDishInStock.bind(null, dish.id)}
                        onLabel="In stock"
                        offLabel="Sold out"
                      />
                      <ActionSelect
                        key={`status-${dish.status}`}
                        label={`Availability for ${dish.name}`}
                        value={dish.status}
                        action={setDishStatus.bind(null, dish.id)}
                        options={DISH_STATUSES.map((s) => ({ value: s, label: DISH_STATUS_LABELS[s] }))}
                      />
                      <Button asChild variant="outline" size="sm">
                        <Link href={`/admin/dishes/${dish.id}`}><Pencil /> Edit</Link>
                      </Button>
                      <DeleteButton
                        iconOnly
                        label={`Delete ${dish.name}`}
                        confirm={`Delete “${dish.name}” from the menu? Past orders are kept.`}
                        action={deleteDish.bind(null, dish.id)}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>

      {categories.length > 0 && dishCount === 0 && (
        <p className="mt-6 text-sm text-muted-foreground">Your categories are ready — now add your first dish.</p>
      )}

      <Panel title="Categories" description="The sections of your menu. Lower position numbers appear first." className="mt-10">
        <ul className="space-y-2.5">
          {categories.map((category) => (
            <li key={category.id} className="flex flex-wrap items-center gap-2">
              <AdminForm action={saveCategory.bind(null, category.id)} className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                <Input name="name" defaultValue={category.name} required maxLength={60} aria-label="Category name" className="h-10 min-w-40 flex-1" />
                <Input name="sortOrder" type="number" inputMode="numeric" defaultValue={category.sortOrder} aria-label="Position" className="h-10 w-20" />
                <label className="flex items-center gap-1.5 text-sm font-medium">
                  <input type="checkbox" name="active" defaultChecked={category.active} className="h-4 w-4 accent-whatsapp" /> Visible
                </label>
                <SubmitButton size="sm" variant="outline">Save</SubmitButton>
              </AdminForm>
              <DeleteButton
                iconOnly
                label={`Delete ${category.name}`}
                confirm={`Delete the “${category.name}” category?`}
                action={deleteCategory.bind(null, category.id)}
              />
            </li>
          ))}
        </ul>
        <AdminForm action={saveCategory.bind(null, null)} success="Category added" resetOnSuccess className="mt-4 flex flex-wrap items-center gap-2 border-t border-charcoal/10 pt-4">
          <Input name="name" required maxLength={60} placeholder="New category name" aria-label="New category name" className="h-10 min-w-40 flex-1" />
          <Input name="sortOrder" type="number" inputMode="numeric" defaultValue={categories.length + 1} aria-label="Position" className="h-10 w-20" />
          <SubmitButton size="sm"><Plus /> Add category</SubmitButton>
        </AdminForm>
      </Panel>
    </>
  );
}
