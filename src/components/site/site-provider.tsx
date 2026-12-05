"use client";

import { createContext, useCallback, useContext } from "react";
import type { PublicSettings } from "@/lib/settings";
import { formatMoney } from "@/lib/money";

const SiteContext = createContext<PublicSettings | null>(null);

export function SiteProvider({ settings, children }: { settings: PublicSettings; children: React.ReactNode }) {
  return <SiteContext.Provider value={settings}>{children}</SiteContext.Provider>;
}

export function useSite() {
  const value = useContext(SiteContext);
  if (!value) throw new Error("useSite must be used inside <SiteProvider>");
  return value;
}

/** Returns a formatter bound to the currency chosen in Admin → Settings. */
export function useMoney() {
  const { currency } = useSite();
  return useCallback((minor: number) => formatMoney(minor, currency), [currency]);
}
