"use client";

import { useState } from "react";
import { AdminForm, ImageField, SubmitButton, ToggleField } from "@/components/admin/controls";
import { Panel } from "@/components/admin/page-header";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import type { ActionResult } from "@/lib/types";

export type ServiceFormValues = {
  type: "TRAINING" | "CATERING";
  title: string;
  summary: string;
  description: string;
  image: string | null;
  price: string;
  priceNote: string;
  duration: string;
  skillLevel: string;
  format: string;
  items: string;
  cohortDates: string;
  active: boolean;
  sortOrder: number;
};

export function ServiceForm({
  action,
  values,
  uploadsEnabled,
  currencySymbol,
  isNew,
}: {
  action: (formData: FormData) => Promise<ActionResult>;
  values: ServiceFormValues;
  uploadsEnabled: boolean;
  currencySymbol: string;
  isNew: boolean;
}) {
  const [type, setType] = useState(values.type);
  const training = type === "TRAINING";

  return (
    <AdminForm action={action} success={isNew ? "Package added" : "Package saved"} redirectTo="/admin/services" className="space-y-5">
      <Panel title="The package">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Type" htmlFor="type">
            <Select id="type" name="type" value={type} onChange={(e) => setType(e.target.value as "TRAINING" | "CATERING")}>
              <option value="TRAINING">Culinary training / masterclass</option>
              <option value="CATERING">Catering / cooking contract</option>
            </Select>
          </Field>
          <Field label="Title" htmlFor="title">
            <Input id="title" name="title" defaultValue={values.title} required maxLength={100} placeholder={training ? "e.g. Group Weekend Class" : "e.g. Wedding Catering"} />
          </Field>
          <Field label="Short summary" htmlFor="summary" className="sm:col-span-2" hint="One or two sentences shown on the card.">
            <Textarea id="summary" name="summary" defaultValue={values.summary} maxLength={300} className="min-h-[72px]" />
          </Field>
          <Field label="Price" htmlFor="price" hint="Leave blank to show “Price on request”.">
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">{currencySymbol}</span>
              <Input id="price" name="price" defaultValue={values.price} inputMode="decimal" className="pl-7" placeholder="0" />
            </div>
          </Field>
          <Field label="Price note" htmlFor="priceNote" hint="Shown beside the price.">
            <Input id="priceNote" name="priceNote" defaultValue={values.priceNote} maxLength={40} placeholder={training ? "per person" : "per guest, from"} />
          </Field>
        </div>
      </Panel>

      <Panel title={training ? "Course details" : "Service details"}>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Duration" htmlFor="duration">
            <Input id="duration" name="duration" defaultValue={values.duration} maxLength={60} placeholder={training ? "e.g. 4 weekends" : "e.g. Full-day service"} />
          </Field>
          <Field label={training ? "Skill level" : "Best for"} htmlFor="skillLevel">
            <Input id="skillLevel" name="skillLevel" defaultValue={values.skillLevel} maxLength={60} placeholder={training ? "e.g. Beginner" : "e.g. 50–500 guests"} />
          </Field>
          <Field label="Format" htmlFor="format">
            <Input id="format" name="format" defaultValue={values.format} maxLength={60} placeholder={training ? "In person / Online" : "At your venue"} />
          </Field>
          <Field
            label={training ? "Curriculum" : "What's included"}
            htmlFor="items"
            className="sm:col-span-3"
            hint={training ? "One module per line." : "One item per line."}
          >
            <Textarea id="items" name="items" defaultValue={values.items} className="min-h-[160px]" />
          </Field>
          {training && (
            <Field label="Next cohort dates" htmlFor="cohortDates" className="sm:col-span-3" hint="One date per line, written like 2027-01-16. Past dates are hidden automatically.">
              <Textarea id="cohortDates" name="cohortDates" defaultValue={values.cohortDates} className="min-h-[88px] font-mono" placeholder="2027-01-16" />
            </Field>
          )}
        </div>
      </Panel>

      {training && (
        <Panel title="Photo">
          <ImageField name="image" defaultValue={values.image} uploadsEnabled={uploadsEnabled} aspect="aspect-[16/10]" />
        </Panel>
      )}
      {!training && <input type="hidden" name="image" value={values.image ?? ""} />}

      <Panel title="Display">
        <div className="grid gap-4 sm:grid-cols-2">
          <ToggleField name="active" label="Show on website" hint="Switch off to hide without deleting." defaultChecked={values.active} />
          <Field label="Position" htmlFor="sortOrder" hint="Lower numbers appear first.">
            <Input id="sortOrder" name="sortOrder" type="number" inputMode="numeric" defaultValue={values.sortOrder} />
          </Field>
        </div>
      </Panel>

      <div className="sticky bottom-[4.5rem] z-10 flex justify-end lg:bottom-4">
        <SubmitButton size="lg" variant="terracotta" className="shadow-lift">
          {isNew ? "Add package" : "Save changes"}
        </SubmitButton>
      </div>
    </AdminForm>
  );
}
