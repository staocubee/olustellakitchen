import type { Metadata } from "next";
import Link from "next/link";
import { Pencil, Plus } from "lucide-react";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { formatMoney } from "@/lib/money";
import { deleteService, setServiceActive } from "@/actions/admin";
import { ActionSwitch, DeleteButton } from "@/components/admin/controls";
import { PageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Services" };

export default async function ServicesAdminPage() {
  const [settings, packages] = await Promise.all([
    getSettings(),
    prisma.servicePackage.findMany({ orderBy: [{ sortOrder: "asc" }, { title: "asc" }] }),
  ]);

  const groups = [
    { type: "TRAINING" as const, title: "Culinary training & masterclasses" },
    { type: "CATERING" as const, title: "Catering & cooking contracts" },
  ];

  return (
    <>
      <PageHeader title="Training & catering" description="The courses and packages shown on the Training & Catering page.">
        <Button asChild variant="terracotta">
          <Link href="/admin/services/new?type=TRAINING"><Plus /> Add a course</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/admin/services/new?type=CATERING"><Plus /> Add a catering package</Link>
        </Button>
      </PageHeader>

      <div className="space-y-8">
        {groups.map((group) => {
          const list = packages.filter((p) => p.type === group.type);
          return (
            <section key={group.type}>
              <h2 className="mb-3 border-b border-charcoal/10 pb-2 text-2xl font-medium">{group.title}</h2>
              {list.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nothing here yet.</p>
              ) : (
                <ul className="space-y-2.5">
                  {list.map((pkg) => (
                    <li key={pkg.id} className="flex flex-col gap-3 rounded-xl border border-charcoal/10 bg-card p-4 shadow-soft sm:flex-row sm:items-center">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">{pkg.title}</p>
                        <p className="text-sm text-muted-foreground">
                          {pkg.price !== null ? formatMoney(pkg.price, settings.currency) : "Price on request"}
                          {pkg.priceNote ? ` ${pkg.priceNote}` : ""}
                          {pkg.duration ? ` · ${pkg.duration}` : ""}
                          {` · ${pkg.items.length} ${group.type === "TRAINING" ? "modules" : "inclusions"}`}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <ActionSwitch
                          key={String(pkg.active)}
                          label={`${pkg.title} visible`}
                          checked={pkg.active}
                          action={setServiceActive.bind(null, pkg.id)}
                          onLabel="Active"
                          offLabel="Hidden"
                        />
                        <Button asChild variant="outline" size="sm">
                          <Link href={`/admin/services/${pkg.id}`}><Pencil /> Edit</Link>
                        </Button>
                        <DeleteButton
                          iconOnly
                          label={`Delete ${pkg.title}`}
                          confirm={`Delete “${pkg.title}”? Existing bookings are kept.`}
                          action={deleteService.bind(null, pkg.id)}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
