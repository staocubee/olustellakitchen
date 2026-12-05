"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, CalendarCheck, ExternalLink, GraduationCap, Images, LayoutDashboard, LogOut, ReceiptText, Settings, UserCog, UtensilsCrossed } from "lucide-react";
import { logout } from "@/actions/auth";
import { cn } from "@/lib/utils";

type NavItem = { href: string; label: string; icon: typeof BarChart3; badge?: "orders" | "bookings"; ownerOnly?: boolean };

const ALL_NAV: NavItem[] = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/orders", label: "Orders", icon: ReceiptText, badge: "orders" },
  { href: "/admin/bookings", label: "Bookings", icon: CalendarCheck, badge: "bookings" },
  { href: "/admin/dishes", label: "Menu", icon: UtensilsCrossed },
  { href: "/admin/services", label: "Services", icon: GraduationCap },
  { href: "/admin/content", label: "Content", icon: Images },
  { href: "/admin/reports", label: "Reports", icon: BarChart3, ownerOnly: true },
  { href: "/admin/settings", label: "Settings", icon: Settings, ownerOnly: true },
  { href: "/admin/account", label: "Account", icon: UserCog },
];

export function AdminNav({
  brandName,
  pending,
  isOwner,
}: {
  brandName: string;
  isOwner: boolean;
  pending: { orders: number; bookings: number };
}) {
  const pathname = usePathname();
  const NAV = ALL_NAV.filter((item) => isOwner || !item.ownerOnly);
  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="grain fixed inset-y-0 left-0 z-30 hidden w-60 flex-col bg-charcoal text-cream lg:flex">
        <div className="px-6 py-6">
          <p className="font-serif text-xl font-medium leading-tight">{brandName}</p>
          <p className="mt-1 text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-saffron">Kitchen admin</p>
        </div>
        <nav className="flex-1 space-y-1 px-3">
          {NAV.map((item) => {
            const count = item.badge ? pending[item.badge] : 0;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  isActive(item.href) ? "bg-cream text-charcoal" : "text-cream/70 hover:bg-cream/10 hover:text-cream",
                )}
              >
                <item.icon className="h-4 w-4" />
                <span className="flex-1">{item.label}</span>
                {count > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-saffron px-1.5 text-[0.7rem] font-bold text-charcoal">
                    {count}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
        <div className="space-y-1 border-t border-cream/10 p-3">
          <Link href="/" target="_blank" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-cream/70 hover:bg-cream/10 hover:text-cream">
            <ExternalLink className="h-4 w-4" /> View website
          </Link>
          <form action={logout}>
            <button type="submit" className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-cream/70 hover:bg-cream/10 hover:text-cream">
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </form>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 bg-charcoal text-cream lg:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <p className="font-serif text-lg font-medium">{brandName}</p>
          <div className="flex items-center gap-1">
            <Link href="/" target="_blank" aria-label="View website" className="flex h-9 w-9 items-center justify-center rounded-full text-cream/70 hover:bg-cream/10">
              <ExternalLink className="h-4 w-4" />
            </Link>
            <form action={logout}>
              <button type="submit" aria-label="Sign out" className="flex h-9 w-9 items-center justify-center rounded-full text-cream/70 hover:bg-cream/10">
                <LogOut className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </header>

      {/* Mobile bottom tab bar — thumb-reachable */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-charcoal/10 bg-background/95 backdrop-blur lg:hidden" aria-label="Admin">
        <ul className="no-scrollbar flex overflow-x-auto px-1 pb-[env(safe-area-inset-bottom)]">
          {NAV.map((item) => {
            const count = item.badge ? pending[item.badge] : 0;
            const active = isActive(item.href);
            return (
              <li key={item.href} className="min-w-[4.4rem] flex-1">
                <Link
                  href={item.href}
                  className={cn(
                    "relative flex flex-col items-center gap-1 px-1 py-2.5 text-[0.65rem] font-semibold",
                    active ? "text-terracotta" : "text-charcoal/60",
                  )}
                >
                  <item.icon className="h-5 w-5" strokeWidth={active ? 2.2 : 1.8} />
                  {item.label}
                  {count > 0 && (
                    <span className="absolute right-[calc(50%-1.4rem)] top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-terracotta px-1 text-[0.6rem] font-bold text-white">
                      {count}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
