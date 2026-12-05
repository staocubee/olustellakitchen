import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { CURRENCIES, toMajorInput } from "@/lib/money";
import { saveService } from "@/actions/admin";
import { PageHeader } from "@/components/admin/page-header";
import { ServiceForm, type ServiceFormValues } from "@/components/admin/service-form";

export const metadata: Metadata = { title: "Edit package" };

/** One page handles both /admin/services/new and /admin/services/<id>. */
export default async function ServiceEditorPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ type?: string }>;
}) {
  const [{ id }, query, settings] = await Promise.all([params, searchParams, getSettings()]);
  const isNew = id === "new";
  const pkg = isNew ? null : await prisma.servicePackage.findUnique({ where: { id } });
  if (!isNew && !pkg) notFound();

  const values: ServiceFormValues = pkg
    ? {
        type: pkg.type,
        title: pkg.title,
        summary: pkg.summary,
        description: pkg.description,
        image: pkg.image,
        price: toMajorInput(pkg.price),
        priceNote: pkg.priceNote ?? "",
        duration: pkg.duration ?? "",
        skillLevel: pkg.skillLevel ?? "",
        format: pkg.format ?? "",
        items: pkg.items.join("\n"),
        cohortDates: pkg.cohortDates.map((d) => d.toISOString().slice(0, 10)).join("\n"),
        active: pkg.active,
        sortOrder: pkg.sortOrder,
      }
    : {
        type: query.type === "CATERING" ? "CATERING" : "TRAINING",
        title: "",
        summary: "",
        description: "",
        image: null,
        price: "",
        priceNote: "",
        duration: "",
        skillLevel: "",
        format: "",
        items: "",
        cohortDates: "",
        active: true,
        sortOrder: 0,
      };

  return (
    <>
      <PageHeader title={pkg ? pkg.title : "Add a package"} back={{ href: "/admin/services", label: "Training & catering" }} />
      <ServiceForm
        isNew={isNew}
        action={saveService.bind(null, pkg?.id ?? null)}
        values={values}
        uploadsEnabled
        currencySymbol={CURRENCIES[settings.currency].symbol}
      />
    </>
  );
}
