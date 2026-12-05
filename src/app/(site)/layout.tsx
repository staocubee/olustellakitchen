import type { Metadata } from "next";
import { getSettings, toPublicSettings } from "@/lib/settings";
import { SiteProvider } from "@/components/site/site-provider";
import { Header } from "@/components/site/header";
import { Footer } from "@/components/site/footer";
import { CartSheet } from "@/components/site/cart-sheet";

// Everything customer-facing reads live CMS data, so render on request.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return {
    title: { default: `${s.brandName} — ${s.tagline}`, template: `%s · ${s.brandName}` },
    description: s.heroSubheadline,
    // The preview image comes from src/app/opengraph-image.jpg.
    openGraph: { title: s.brandName, description: s.heroSubheadline, type: "website" },
  };
}

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const settings = await getSettings();
  return (
    <SiteProvider settings={toPublicSettings(settings)}>
      <div className="flex min-h-dvh flex-col">
        <Header />
        <main className="flex-1">{children}</main>
        <Footer settings={settings} />
      </div>
      <CartSheet />
    </SiteProvider>
  );
}
