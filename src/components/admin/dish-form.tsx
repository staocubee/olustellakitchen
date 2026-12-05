"use client";

import { useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import { AdminForm, ImageField, SubmitButton, ToggleField } from "@/components/admin/controls";
import { Panel } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { DIETARY_TAGS, DISH_STATUSES, DISH_STATUS_LABELS } from "@/lib/constants";
import { toMajorInput } from "@/lib/money";
import type { ActionResult } from "@/lib/types";

type Option = { id: string; name: string; price: number };
type Row = { key: string; id: string; name: string; price: string };

export type DishFormValues = {
  name: string;
  description: string;
  image: string | null;
  categoryId: string;
  leadTime: string | null;
  status: (typeof DISH_STATUSES)[number];
  dietaryTags: string[];
  featured: boolean;
  dailySpecial: boolean;
  active: boolean;
  sortOrder: number;
  variants: Option[];
  addOns: Option[];
};

/** Editable list of name + price rows (portion sizes or extras). */
function OptionRows({
  prefix,
  initial,
  namePlaceholder,
  addLabel,
  currencySymbol,
  minRows,
}: {
  prefix: "variant" | "addOn";
  initial: Option[];
  namePlaceholder: string;
  addLabel: string;
  currencySymbol: string;
  minRows: number;
}) {
  const counter = useRef(0);
  const blank = (): Row => ({ key: `new-${counter.current++}`, id: "", name: "", price: "" });
  const [rows, setRows] = useState<Row[]>(() => {
    const existing = initial.map((o) => ({ key: o.id, id: o.id, name: o.name, price: toMajorInput(o.price) }));
    return existing.length >= minRows ? existing : [...existing, ...Array.from({ length: minRows - existing.length }, blank)];
  });

  const update = (key: string, patch: Partial<Row>) => setRows((cur) => cur.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  return (
    <div className="space-y-2">
      {rows.map((row) => (
        <div key={row.key} className="flex items-center gap-2">
          <input type="hidden" name={`${prefix}Id`} value={row.id} />
          <Input
            name={`${prefix}Name`}
            value={row.name}
            onChange={(e) => update(row.key, { name: e.target.value })}
            placeholder={namePlaceholder}
            aria-label="Name"
            maxLength={60}
            className="min-w-0 flex-1"
          />
          <div className="relative w-32 shrink-0">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">{currencySymbol}</span>
            <Input
              name={`${prefix}Price`}
              value={row.price}
              onChange={(e) => update(row.key, { price: e.target.value.replace(/[^\d.,]/g, "") })}
              placeholder="0"
              inputMode="decimal"
              aria-label="Price"
              className="pl-7"
            />
          </div>
          <button
            type="button"
            onClick={() => setRows((cur) => (cur.length > minRows ? cur.filter((r) => r.key !== row.key) : cur.map((r) => (r.key === row.key ? { ...r, name: "", price: "" } : r))))}
            aria-label="Remove row"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-red-50 hover:text-red-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={() => setRows((cur) => [...cur, blank()])}>
        <Plus /> {addLabel}
      </Button>
    </div>
  );
}

export function DishForm({
  action,
  values,
  categories,
  uploadsEnabled,
  currencySymbol,
  isNew,
}: {
  action: (formData: FormData) => Promise<ActionResult>;
  values: DishFormValues;
  categories: { id: string; name: string }[];
  uploadsEnabled: boolean;
  currencySymbol: string;
  isNew: boolean;
}) {
  const knownTags = DIETARY_TAGS as readonly string[];
  const customTags = values.dietaryTags.filter((t) => !knownTags.includes(t));

  return (
    <AdminForm action={action} success={isNew ? "Dish added" : "Dish saved"} redirectTo="/admin/dishes" className="space-y-5">
      <Panel title="The dish">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" htmlFor="name" className="sm:col-span-2">
            <Input id="name" name="name" defaultValue={values.name} required maxLength={80} placeholder="e.g. Party Jollof Rice" />
          </Field>
          <Field label="Description" htmlFor="description" className="sm:col-span-2" hint="One or two appetising sentences.">
            <Textarea id="description" name="description" defaultValue={values.description} maxLength={600} />
          </Field>
          <Field label="Category" htmlFor="categoryId">
            <Select id="categoryId" name="categoryId" defaultValue={values.categoryId} required>
              <option value="" disabled>Choose a category…</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Prep / lead time" htmlFor="leadTime" hint="Shown on the dish card.">
            <Input id="leadTime" name="leadTime" defaultValue={values.leadTime ?? ""} maxLength={40} placeholder="e.g. 45 mins, or 24 hrs notice" />
          </Field>
        </div>
      </Panel>

      <Panel title="Photo" description="A bright, close-up photo sells the dish. Landscape works best.">
        <ImageField name="image" defaultValue={values.image} uploadsEnabled={uploadsEnabled} />
      </Panel>

      <Panel title="Portion sizes & prices" description="Every dish needs at least one. Examples: Single Plate, 2L Bowl, Party Tray.">
        <OptionRows prefix="variant" initial={values.variants} namePlaceholder="Portion name" addLabel="Add a portion size" currencySymbol={currencySymbol} minRows={1} />
      </Panel>

      <Panel title="Extras / add-ons" description="Optional things customers can add, each with its own price.">
        <OptionRows prefix="addOn" initial={values.addOns} namePlaceholder="e.g. Extra chicken" addLabel="Add an extra" currencySymbol={currencySymbol} minRows={0} />
      </Panel>

      <Panel title="Availability & display">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Availability" htmlFor="status">
            <Select id="status" name="status" defaultValue={values.status}>
              {DISH_STATUSES.map((s) => (
                <option key={s} value={s}>{DISH_STATUS_LABELS[s]}</option>
              ))}
            </Select>
          </Field>
          <Field label="Position in its category" htmlFor="sortOrder" hint="Lower numbers appear first.">
            <Input id="sortOrder" name="sortOrder" type="number" inputMode="numeric" defaultValue={values.sortOrder} />
          </Field>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <ToggleField name="active" label="Show on menu" defaultChecked={values.active} />
          <ToggleField name="featured" label="Featured" hint="On the home page" defaultChecked={values.featured} />
          <ToggleField name="dailySpecial" label="Today's special" hint="On the home page" defaultChecked={values.dailySpecial} />
        </div>

        <fieldset className="mt-5">
          <legend className="text-[0.8rem] font-semibold text-charcoal/80">Dietary tags</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {DIETARY_TAGS.map((tag) => (
              <label key={tag} className="cursor-pointer">
                <input type="checkbox" name="dietaryTags" value={tag} defaultChecked={values.dietaryTags.includes(tag)} className="peer sr-only" />
                <span className="inline-block rounded-full border border-charcoal/15 bg-white/60 px-3 py-1.5 text-sm font-medium transition-colors peer-checked:border-terracotta peer-checked:bg-terracotta peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
                  {tag}
                </span>
              </label>
            ))}
          </div>
          <Input name="customTags" defaultValue={customTags.join(", ")} placeholder="Other tags, separated by commas" aria-label="Other tags" className="mt-3 max-w-md" />
        </fieldset>
      </Panel>

      <div className="sticky bottom-[4.5rem] z-10 flex justify-end lg:bottom-4">
        <SubmitButton size="lg" variant="terracotta" className="shadow-lift">
          {isNew ? "Add dish" : "Save changes"}
        </SubmitButton>
      </div>
    </AdminForm>
  );
}
