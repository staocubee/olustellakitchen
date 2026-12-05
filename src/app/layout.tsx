import type { Metadata, Viewport } from "next";
import { DM_Sans, Fraunces } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const sans = DM_Sans({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const serif = Fraunces({ subsets: ["latin"], variable: "--font-serif", display: "swap" });

export const metadata: Metadata = {
  metadataBase: process.env.NEXT_PUBLIC_SITE_URL ? new URL(process.env.NEXT_PUBLIC_SITE_URL) : undefined,
  title: {
    default: "Olustella's Kitchen — Fresh meals, catering & culinary training",
    template: "%s · Olustella's Kitchen",
  },
  description:
    "Order freshly cooked meals, book event catering or a private chef, and join hands-on culinary training. Checkout in seconds on WhatsApp.",
};

export const viewport: Viewport = {
  themeColor: "#1d1a17",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // Browser extensions (Grammarly, dark-mode and colour-picker tools, etc.) add
    // attributes to <html>/<body> before React hydrates. suppressHydrationWarning
    // ignores those on these two tags only — mismatches deeper in the tree still report.
    <html lang="en" className={`${sans.variable} ${serif.variable}`} suppressHydrationWarning>
      <body suppressHydrationWarning>
        {children}
        <Toaster
          position="top-center"
          toastOptions={{
            classNames: {
              toast: "!rounded-xl !border-charcoal/10 !bg-card !text-charcoal !shadow-lift !font-sans",
              actionButton: "!bg-terracotta !text-white !rounded-full",
            },
          }}
        />
      </body>
    </html>
  );
}
