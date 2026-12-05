import { cache } from "react";
import type { SiteSettings } from "@prisma/client";
import { prisma } from "@/lib/db";
import { providerConfigured } from "@/lib/payments";
import type { CurrencyCode } from "@/lib/money";

/**
 * The single settings row. Created with sensible defaults the first time it is
 * read, so the site renders even on an un-seeded database.
 */
export const getSettings = cache(async (): Promise<SiteSettings> => {
  const existing = await prisma.siteSettings.findUnique({ where: { id: "site" } });
  if (existing) return existing;
  const fallbackNumber = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "").replace(/\D/g, "");
  return prisma.siteSettings.upsert({
    where: { id: "site" },
    update: {},
    create: { id: "site", brandName: "Olustella's Kitchen", ...(fallbackNumber ? { whatsappNumber: fallbackNumber } : {}) },
  });
});

/** The subset of settings that is safe and useful to hand to client components. */
export type PublicSettings = {
  brandName: string;
  currency: CurrencyCode;
  whatsappNumber: string;
  deliveryEnabled: boolean;
  pickupEnabled: boolean;
  pickupAddress: string | null;
  orderNotice: string | null;
  bankTransferEnabled: boolean;
  payOnDeliveryEnabled: boolean;
  onlinePaymentEnabled: boolean;
  uploadsEnabled: boolean;
};

export function toPublicSettings(s: SiteSettings): PublicSettings {
  return {
    brandName: s.brandName,
    currency: s.currency,
    whatsappNumber: s.whatsappNumber,
    deliveryEnabled: s.deliveryEnabled,
    pickupEnabled: s.pickupEnabled,
    pickupAddress: s.pickupAddress,
    orderNotice: s.orderNotice,
    bankTransferEnabled: s.bankTransferEnabled,
    payOnDeliveryEnabled: s.payOnDeliveryEnabled,
    // Only offer online payment when it is switched on AND the provider's key is present.
    onlinePaymentEnabled: s.onlinePaymentEnabled && providerConfigured(s.onlineProvider),
    uploadsEnabled: true, // Cloudinary if configured, otherwise stored in the database
  };
}
