import type { Metadata } from "next";
import { getMenu } from "@/lib/queries";
import { getSettings } from "@/lib/settings";
import { MenuBrowser } from "@/components/site/menu-browser";

export const metadata: Metadata = {
  title: "Menu",
  description: "Browse the full menu — mains, soups & stews, small chops, pastries and drinks. Order online and confirm on WhatsApp.",
};

export default async function MenuPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const [{ categories, dishes }, settings, params] = await Promise.all([getMenu(), getSettings(), searchParams]);

  return (
    <div className="container pb-20 pt-10 md:pt-14">
      <header className="max-w-2xl">
        <p className="eyebrow">The menu</p>
        <h1 className="mt-3 text-4xl font-medium sm:text-5xl">Cooked fresh, to order.</h1>
        <p className="mt-4 leading-relaxed text-muted-foreground">
          Pick your dishes, choose a portion and any extras, then check out — we&apos;ll confirm everything with you on WhatsApp.
        </p>
        {settings.orderNotice && (
          <p className="mt-5 rounded-lg border border-saffron/40 bg-saffron-soft/60 px-4 py-3 text-sm font-medium text-charcoal">
            {settings.orderNotice}
          </p>
        )}
      </header>

      <div className="mt-8">
        {dishes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-charcoal/20 py-24 text-center">
            <p className="font-serif text-2xl">The menu is being prepared.</p>
            <p className="mt-2 text-sm text-muted-foreground">Please check back shortly.</p>
          </div>
        ) : (
          <MenuBrowser categories={categories} dishes={dishes} initialCategory={params.category} />
        )}
      </div>
    </div>
  );
}
