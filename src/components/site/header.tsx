"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useSite } from "@/components/site/site-provider";
import { useHydrated } from "@/hooks/use-hydrated";
import { cartCount, useCart } from "@/store/cart";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/menu", label: "Menu" },
  { href: "/services", label: "Training & Catering" },
  { href: "/#about", label: "Our Story" },
  { href: "/#gallery", label: "Gallery" },
];

export function Header() {
  const { brandName } = useSite();
  const pathname = usePathname();
  const hydrated = useHydrated();
  const count = useCart((s) => cartCount(s.items));
  const openCart = useCart((s) => s.open);
  const [navOpen, setNavOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-charcoal/10 bg-background/85 backdrop-blur-md">
      <div className="container flex h-16 items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <Sheet open={navOpen} onOpenChange={setNavOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="-ml-2 md:hidden" aria-label="Open navigation">
                <Menu className="!size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="p-6">
              <SheetTitle>{brandName}</SheetTitle>
              <SheetDescription className="sr-only">Site navigation</SheetDescription>
              <nav className="mt-8 flex flex-col">
                {[{ href: "/", label: "Home" }, ...NAV].map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setNavOpen(false)}
                    className="border-b border-charcoal/10 py-4 font-serif text-xl"
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>
            </SheetContent>
          </Sheet>

          <Link href="/" className="flex items-center gap-2.5 font-serif text-xl font-semibold tracking-tight sm:text-2xl">
            <Image src="/brand/logo.png" alt="" width={40} height={40} priority className="h-9 w-9 rounded-full ring-1 ring-charcoal/10 sm:h-10 sm:w-10" />
            {brandName}
          </Link>
        </div>

        <nav className="hidden items-center gap-7 md:flex">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "text-sm font-medium text-charcoal/70 transition-colors hover:text-terracotta",
                pathname === item.href && "text-terracotta",
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <Button onClick={openCart} variant="default" size="sm" className="relative" aria-label="Open basket">
          <ShoppingBag />
          <span className="hidden sm:inline">Basket</span>
          {hydrated && count > 0 && (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-saffron px-1 text-[0.7rem] font-bold text-charcoal">
              {count}
            </span>
          )}
        </Button>
      </div>
    </header>
  );
}
