import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "@/components/admin/login-form";

export const metadata: Metadata = { title: "Vendor login", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ callbackUrl?: string }> }) {
  const { callbackUrl } = await searchParams;
  // Auth.js passes an absolute callbackUrl; keep only the path.
  let path = "/admin";
  if (callbackUrl) {
    try {
      const url = new URL(callbackUrl, "http://localhost");
      if (url.pathname.startsWith("/admin")) path = url.pathname + url.search;
    } catch {
      /* ignore a malformed callbackUrl */
    }
  }

  return (
    <div className="grain flex min-h-dvh items-center justify-center bg-charcoal px-5 py-12">
      <div className="w-full max-w-sm rounded-2xl bg-background p-7 shadow-lift">
        <p className="eyebrow">Kitchen admin</p>
        <h1 className="mt-2 text-3xl font-medium">Welcome back</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">Sign in to manage your menu, orders and bookings.</p>
        <LoginForm callbackUrl={path} />
        <Link href="/" className="mt-6 block text-center text-sm text-muted-foreground underline-offset-4 hover:underline">
          ← Back to the website
        </Link>
      </div>
    </div>
  );
}
