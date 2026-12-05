import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { prisma } from "@/lib/db";
import { addGalleryImage, deleteGalleryImage, deleteTestimonial, saveTestimonial } from "@/actions/admin";
import { AdminForm, DeleteButton, ImageField, SubmitButton } from "@/components/admin/controls";
import { PageHeader, Panel } from "@/components/admin/page-header";
import { SmartImage } from "@/components/smart-image";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";

export const metadata: Metadata = { title: "Content" };

function RatingSelect({ defaultValue = 5 }: { defaultValue?: number }) {
  return (
    <Select name="rating" defaultValue={defaultValue} aria-label="Rating" className="h-10 w-28">
      {[5, 4, 3, 2, 1].map((n) => (
        <option key={n} value={n}>{n} star{n === 1 ? "" : "s"}</option>
      ))}
    </Select>
  );
}

export default async function ContentPage() {
  const [testimonials, gallery] = await Promise.all([
    prisma.testimonial.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] }),
    prisma.galleryImage.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] }),
  ]);
  const uploadsEnabled = true;

  return (
    <>
      <PageHeader title="Content" description="The gallery and customer testimonials on your home page." />

      <div className="space-y-6">
        <Panel title="Gallery" description="Photos of plated dishes, events and training classes. The home page shows the first 12.">
          {gallery.length > 0 && (
            <ul className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {gallery.map((img) => (
                <li key={img.id} className="overflow-hidden rounded-lg border border-charcoal/10 bg-white/60">
                  <div className="relative aspect-square bg-cream-deep">
                    <SmartImage src={img.url} alt={img.caption ?? "Gallery photo"} sizes="(max-width: 640px) 50vw, 25vw" />
                  </div>
                  <div className="flex items-center justify-between gap-2 p-2">
                    <p className="min-w-0 truncate text-xs text-muted-foreground">
                      {img.tag && <span className="font-semibold text-terracotta">{img.tag} · </span>}
                      {img.caption || "No caption"}
                    </p>
                    <DeleteButton iconOnly label="Delete photo" confirm="Remove this photo from the gallery?" action={deleteGalleryImage.bind(null, img.id)} />
                  </div>
                </li>
              ))}
            </ul>
          )}
          <AdminForm action={addGalleryImage} success="Photo added" className="space-y-4 rounded-lg border border-dashed border-charcoal/20 p-4" key={gallery.length}>
            <p className="text-sm font-semibold">Add a photo</p>
            <ImageField name="url" uploadsEnabled={uploadsEnabled} aspect="aspect-square" />
            <div className="grid gap-3 sm:grid-cols-[1fr_180px_auto] sm:items-end">
              <Field label="Caption (optional)" htmlFor="g-caption">
                <Input id="g-caption" name="caption" maxLength={120} placeholder="e.g. Wedding reception for 300 guests" />
              </Field>
              <Field label="Tag (optional)" htmlFor="g-tag">
                <Select id="g-tag" name="tag" defaultValue="">
                  <option value="">None</option>
                  <option>Dishes</option>
                  <option>Events</option>
                  <option>Training</option>
                  <option>Kitchen</option>
                </Select>
              </Field>
              <SubmitButton><Plus /> Add photo</SubmitButton>
            </div>
          </AdminForm>
        </Panel>

        <Panel title="Testimonials" description="Kind words from customers. Untick “Show” to hide one without deleting it.">
          <ul className="space-y-4">
            {testimonials.map((t) => (
              <li key={t.id} className="rounded-lg border border-charcoal/10 bg-white/60 p-3">
                <AdminForm action={saveTestimonial.bind(null, t.id)} className="space-y-2.5">
                  <Textarea name="quote" defaultValue={t.quote} required maxLength={500} aria-label="Testimonial" className="min-h-[72px]" />
                  <div className="flex flex-wrap items-center gap-2">
                    <Input name="name" defaultValue={t.name} required maxLength={60} aria-label="Customer name" className="h-10 min-w-36 flex-1" />
                    <Input name="role" defaultValue={t.role ?? ""} maxLength={80} placeholder="e.g. Bride, Lekki" aria-label="Role or location" className="h-10 min-w-36 flex-1" />
                    <RatingSelect defaultValue={t.rating} />
                    <label className="flex items-center gap-1.5 text-sm font-medium">
                      <input type="checkbox" name="active" defaultChecked={t.active} className="h-4 w-4 accent-whatsapp" /> Show
                    </label>
                    <SubmitButton size="sm" variant="outline">Save</SubmitButton>
                    <DeleteButton iconOnly label="Delete testimonial" confirm={`Delete the testimonial from ${t.name}?`} action={deleteTestimonial.bind(null, t.id)} />
                  </div>
                </AdminForm>
              </li>
            ))}
          </ul>
          <AdminForm action={saveTestimonial.bind(null, null)} success="Testimonial added" resetOnSuccess className="mt-4 space-y-2.5 rounded-lg border border-dashed border-charcoal/20 p-4">
            <p className="text-sm font-semibold">Add a testimonial</p>
            <Textarea name="quote" required maxLength={500} placeholder="What did the customer say?" aria-label="Testimonial" className="min-h-[72px]" />
            <div className="flex flex-wrap items-center gap-2">
              <Input name="name" required maxLength={60} placeholder="Customer name" aria-label="Customer name" className="h-10 min-w-36 flex-1" />
              <Input name="role" maxLength={80} placeholder="e.g. Bride, Lekki" aria-label="Role or location" className="h-10 min-w-36 flex-1" />
              <RatingSelect />
              <SubmitButton size="sm"><Plus /> Add</SubmitButton>
            </div>
          </AdminForm>
        </Panel>
      </div>
    </>
  );
}
