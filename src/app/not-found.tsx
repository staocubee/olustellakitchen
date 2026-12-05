import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="eyebrow">404</p>
      <h1 className="text-4xl font-medium">We couldn&apos;t find that page.</h1>
      <p className="max-w-sm text-muted-foreground">The link may be old, or the page may have moved.</p>
      <div className="mt-2 flex gap-3">
        <Link href="/" className="rounded-full bg-charcoal px-5 py-2.5 text-sm font-semibold text-cream">
          Go home
        </Link>
        <Link href="/menu" className="rounded-full border border-charcoal/20 px-5 py-2.5 text-sm font-semibold">
          See the menu
        </Link>
      </div>
    </div>
  );
}
