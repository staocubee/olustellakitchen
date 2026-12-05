"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { prisma } from "@/lib/db";
import { getSettings, toPublicSettings } from "@/lib/settings";
import { withUniqueReference } from "@/lib/reference";
import { isOwnCloudinaryUrl } from "@/lib/cloudinary";
import { notifyNewOrder } from "@/lib/notify";
import type { ActionResult } from "@/lib/types";

const phone = z
  .string()
  .trim()
  .regex(/^\+?[\d\s()-]{7,20}$/, "Enter a valid phone / WhatsApp number");

const orderSchema = z.object({
  items: z
    .array(
      z.object({
        dishId: z.string().min(1),
        variantId: z.string().min(1),
        addOnIds: z.array(z.string()).max(30),
        quantity: z.number().int().min(1).max(200),
        note: z.string().trim().max(300).optional(),
      }),
    )
    .min(1, "Your basket is empty")
    .max(60),
  fulfilment: z.enum(["DELIVERY", "PICKUP"]),
  zoneId: z.string().optional(),
  customerName: z.string().trim().min(2, "Enter your name").max(80),
  phone,
  email: z.union([z.literal(""), z.string().trim().email("Enter a valid email")]).optional(),
  address: z.string().trim().max(300).optional(),
  deliveryDate: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]).optional(),
  deliveryTime: z.union([z.literal(""), z.string().regex(/^\d{2}:\d{2}$/)]).optional(),
  notes: z.string().trim().max(600).optional(),
  paymentMethod: z.enum(["BANK_TRANSFER", "PAY_ON_DELIVERY", "ONLINE"]),
});

export type CreateOrderInput = z.input<typeof orderSchema>;

/**
 * Saves an order. Prices, add-ons and the delivery fee are ALWAYS re-read from
 * the database — nothing the browser sends about money is trusted.
 */
export async function createOrder(input: CreateOrderInput): Promise<ActionResult<{ orderId: string }>> {
  const parsed = orderSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check your details." };
  }
  const data = parsed.data;

  try {
    const settings = await getSettings();
    const pub = toPublicSettings(settings);

    // Fulfilment
    if (data.fulfilment === "DELIVERY" && !pub.deliveryEnabled) {
      return { ok: false, error: "Delivery is not available right now. Please choose pickup." };
    }
    if (data.fulfilment === "PICKUP" && !pub.pickupEnabled) {
      return { ok: false, error: "Pickup is not available right now. Please choose delivery." };
    }

    // Payment method must be one the vendor has switched on
    const allowed = {
      BANK_TRANSFER: pub.bankTransferEnabled,
      PAY_ON_DELIVERY: pub.payOnDeliveryEnabled,
      ONLINE: pub.onlinePaymentEnabled,
    };
    if (!allowed[data.paymentMethod]) {
      return { ok: false, error: "That payment method is not available. Please pick another." };
    }
    if (data.paymentMethod === "ONLINE" && !data.email) {
      return { ok: false, error: "An email address is needed to pay online." };
    }

    // Delivery zone
    let deliveryFee = 0;
    let zoneName: string | null = null;
    let deliveryNote: string | null = null;
    if (data.fulfilment === "DELIVERY") {
      if (!data.address || data.address.length < 5) {
        return { ok: false, error: "Enter your delivery address." };
      }
      const zones = await prisma.deliveryZone.findMany({ where: { active: true } });
      if (zones.length > 0) {
        const zone = zones.find((z) => z.id === data.zoneId);
        if (!zone) return { ok: false, error: "Choose your delivery area." };
        // A quoted area adds nothing now; the vendor sets the fee on the order afterwards.
        deliveryNote = zone.feeNote?.trim() || null;
        deliveryFee = deliveryNote ? 0 : zone.fee;
        zoneName = zone.name;
      }
    }

    // Items
    const dishes = await prisma.dish.findMany({
      where: { id: { in: [...new Set(data.items.map((i) => i.dishId))] }, active: true },
      include: { variants: true, addOns: true },
    });
    const byId = new Map(dishes.map((d) => [d.id, d]));

    const lines: {
      dishId: string;
      name: string;
      variantName: string;
      unitPrice: number;
      quantity: number;
      addOns: { name: string; price: number }[];
      note: string | null;
      lineTotal: number;
    }[] = [];
    for (const item of data.items) {
      const dish = byId.get(item.dishId);
      if (!dish) return { ok: false, error: "An item in your basket is no longer on the menu. Please remove it." };
      if (dish.status === "SOLD_OUT") return { ok: false, error: `${dish.name} has just sold out. Please remove it.` };
      const variant = dish.variants.find((v) => v.id === item.variantId);
      if (!variant) {
        return { ok: false, error: `The portion you chose for ${dish.name} has changed. Please add it again.` };
      }
      const addOns: { name: string; price: number }[] = [];
      for (const id of new Set(item.addOnIds)) {
        const addOn = dish.addOns.find((a) => a.id === id);
        if (!addOn) return { ok: false, error: `An extra for ${dish.name} has changed. Please add it again.` };
        addOns.push({ name: addOn.name, price: addOn.price });
      }
      const unit = variant.price + addOns.reduce((sum, a) => sum + a.price, 0);
      lines.push({
        dishId: dish.id,
        name: dish.name,
        variantName: variant.name,
        unitPrice: unit,
        quantity: item.quantity,
        addOns,
        note: item.note || null,
        lineTotal: unit * item.quantity,
      });
    }

    const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0);
    const total = subtotal + deliveryFee;

    const order = await withUniqueReference("ORD", (reference) =>
      prisma.order.create({
        data: {
          reference,
          fulfilment: data.fulfilment,
          customerName: data.customerName,
          phone: data.phone,
          email: data.email || null,
          address: data.fulfilment === "DELIVERY" ? data.address || null : null,
          zoneName,
          deliveryDate: data.deliveryDate || null,
          deliveryTime: data.deliveryTime || null,
          notes: data.notes || null,
          currency: settings.currency,
          subtotal,
          deliveryFee,
          deliveryNote,
          total,
          paymentMethod: data.paymentMethod,
          items: { create: lines },
        },
        select: { id: true },
      }),
    );

    revalidatePath("/admin", "layout");
    // Email the vendor once the response has gone out, so checkout never waits on SMTP.
    after(() => notifyNewOrder(order.id));
    return { ok: true, data: { orderId: order.id } };
  } catch (error) {
    console.error("createOrder failed", error);
    return { ok: false, error: "We couldn't save your order. Please try again." };
  }
}

const receiptSchema = z.object({
  kind: z.enum(["order", "booking"]),
  id: z.string().min(1).max(64),
  url: z.string().url().max(500),
});

/** Attaches an uploaded payment receipt to an order or booking. */
export async function attachReceipt(input: z.input<typeof receiptSchema>): Promise<ActionResult> {
  const parsed = receiptSchema.safeParse(input);
  // Receipts may only point at files uploaded to this site's own Cloudinary account.
  if (!parsed.success || !isOwnCloudinaryUrl(parsed.data.url)) {
    // (Receipts stored in the database are attached by /api/upload itself.)
    return { ok: false, error: "That upload could not be attached." };
  }
  try {
    if (parsed.data.kind === "order") {
      await prisma.order.update({ where: { id: parsed.data.id }, data: { receiptUrl: parsed.data.url } });
    } else {
      await prisma.booking.update({ where: { id: parsed.data.id }, data: { receiptUrl: parsed.data.url } });
    }
    revalidatePath("/admin", "layout");
    return { ok: true, data: null };
  } catch {
    return { ok: false, error: "That upload could not be attached." };
  }
}
