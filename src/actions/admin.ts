"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { requireOwner, requireStaff } from "@/auth";
import { prisma } from "@/lib/db";
import { toMinor } from "@/lib/money";
import { lines, slugify } from "@/lib/utils";
import { BOOKING_STATUSES, DISH_STATUSES, ORDER_STATUSES } from "@/lib/constants";
import type { ActionResult } from "@/lib/types";

/** An error whose message is safe and useful to show the vendor. */
class UserError extends Error {}

/** Auth check + error handling + cache refresh shared by every admin action. */
async function run(work: () => Promise<void>, access: "staff" | "owner" = "staff"): Promise<ActionResult> {
  try {
    if (access === "owner") await requireOwner();
    else await requireStaff();
    await work();
    revalidatePath("/", "layout");
    return { ok: true, data: null };
  } catch (error) {
    if (error instanceof UserError) return { ok: false, error: error.message };
    if (error instanceof Error && error.message === "Owner only") {
      return { ok: false, error: "Only the owner can change this." };
    }
    if (error instanceof Error && error.message === "Not authorised") {
      return { ok: false, error: "Your session has expired. Please sign in again." };
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      return { ok: false, error: "That item no longer exists. Refresh the page." };
    }
    console.error("Admin action failed", error);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

// ───────────── form helpers ─────────────

const text = (fd: FormData, key: string, max = 2000) => String(fd.get(key) ?? "").trim().slice(0, max);
const nullable = (fd: FormData, key: string, max = 2000) => text(fd, key, max) || null;
const checked = (fd: FormData, key: string) => fd.get(key) === "on" || fd.get(key) === "true";
const int = (fd: FormData, key: string, fallback = 0) => {
  const n = Number.parseInt(String(fd.get(key) ?? ""), 10);
  return Number.isFinite(n) ? n : fallback;
};

function required(fd: FormData, key: string, label: string, max = 200) {
  const value = text(fd, key, max);
  if (!value) throw new UserError(`${label} is required.`);
  return value;
}

function imageUrl(fd: FormData, key: string) {
  const value = text(fd, key, 600);
  if (!value) return null;
  // https links, or a file that ships with the site (e.g. /brand/chef.jpg)
  if (!/^(https:\/\/\S+|\/(?!\/)\S*)$/i.test(value)) throw new UserError("Image links must start with https://");
  return value;
}

/** "a@x.com, b@y.com" → validated, de-duplicated, comma-joined (or null). */
function emailList(fd: FormData, key: string) {
  const parts = text(fd, key, 400).split(/[,;\s]+/).map((p) => p.trim().toLowerCase()).filter(Boolean);
  for (const p of parts) {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(p)) throw new UserError(`"${p}" is not a valid email address.`);
  }
  return parts.length ? [...new Set(parts)].slice(0, 5).join(", ") : null;
}

function price(value: FormDataEntryValue | null, label: string) {
  const minor = toMinor(String(value ?? ""));
  if (minor === null) throw new UserError(`Enter a valid price for ${label}.`);
  return minor;
}

async function uniqueSlug(base: string, taken: (slug: string) => Promise<boolean>) {
  const root = slugify(base) || "item";
  let slug = root;
  for (let i = 2; await taken(slug); i++) slug = `${root}-${i}`;
  return slug;
}

// ───────────── Categories ─────────────

export async function saveCategory(id: string | null, fd: FormData) {
  return run(async () => {
    const name = required(fd, "name", "Category name", 60);
    const data = { name, sortOrder: int(fd, "sortOrder"), active: id ? checked(fd, "active") : true };
    if (id) {
      await prisma.category.update({ where: { id }, data });
    } else {
      const slug = await uniqueSlug(name, async (s) => Boolean(await prisma.category.findUnique({ where: { slug: s } })));
      await prisma.category.create({ data: { ...data, slug } });
    }
  });
}

export async function deleteCategory(id: string) {
  return run(async () => {
    const count = await prisma.dish.count({ where: { categoryId: id } });
    if (count > 0) {
      throw new UserError(`This category still has ${count} dish${count === 1 ? "" : "es"}. Move or delete them first.`);
    }
    await prisma.category.delete({ where: { id } });
  });
}

// ───────────── Dishes ─────────────

type OptionRow = { id: string; name: string; price: number; sortOrder: number };

function optionRows(fd: FormData, prefix: "variant" | "addOn", label: string): OptionRow[] {
  const ids = fd.getAll(`${prefix}Id`);
  const names = fd.getAll(`${prefix}Name`);
  const prices = fd.getAll(`${prefix}Price`);
  const rows: OptionRow[] = [];
  names.forEach((raw, i) => {
    const name = String(raw).trim().slice(0, 60);
    if (!name) return; // blank rows are ignored
    rows.push({ id: String(ids[i] ?? ""), name, price: price(prices[i] ?? null, `${label} "${name}"`), sortOrder: rows.length });
  });
  return rows;
}

export async function saveDish(id: string | null, fd: FormData) {
  return run(async () => {
    const name = required(fd, "name", "Dish name", 80);
    const categoryId = required(fd, "categoryId", "Category");
    const status = text(fd, "status") as (typeof DISH_STATUSES)[number];
    if (!DISH_STATUSES.includes(status)) throw new UserError("Choose an availability status.");

    const variants = optionRows(fd, "variant", "portion");
    const addOns = optionRows(fd, "addOn", "extra");
    if (variants.length === 0) throw new UserError("Add at least one portion size with a price.");

    const tags = [
      ...fd.getAll("dietaryTags").map(String),
      ...text(fd, "customTags", 200).split(","),
    ]
      .map((t) => t.trim().slice(0, 30))
      .filter(Boolean);

    const data = {
      name,
      description: text(fd, "description", 600),
      image: imageUrl(fd, "image"),
      categoryId,
      leadTime: nullable(fd, "leadTime", 40),
      status,
      dietaryTags: [...new Set(tags)],
      featured: checked(fd, "featured"),
      dailySpecial: checked(fd, "dailySpecial"),
      active: checked(fd, "active"),
      sortOrder: int(fd, "sortOrder"),
    };

    await prisma.$transaction(async (tx) => {
      let dishId = id;
      if (dishId) {
        await tx.dish.update({ where: { id: dishId }, data });
      } else {
        const slug = await uniqueSlug(name, async (s) => Boolean(await tx.dish.findUnique({ where: { slug: s } })));
        dishId = (await tx.dish.create({ data: { ...data, slug }, select: { id: true } })).id;
      }

      // Portions and extras keep their ids when edited, so baskets customers
      // already have open keep working.
      const existingVariants = await tx.dishVariant.findMany({ where: { dishId }, select: { id: true } });
      const existingAddOns = await tx.dishAddOn.findMany({ where: { dishId }, select: { id: true } });
      const variantIds = new Set(existingVariants.map((v) => v.id));
      const addOnIds = new Set(existingAddOns.map((a) => a.id));

      const keptVariants = variants.filter((v) => variantIds.has(v.id)).map((v) => v.id);
      const keptAddOns = addOns.filter((a) => addOnIds.has(a.id)).map((a) => a.id);
      await tx.dishVariant.deleteMany({ where: { dishId, id: { notIn: keptVariants } } });
      await tx.dishAddOn.deleteMany({ where: { dishId, id: { notIn: keptAddOns } } });

      for (const v of variants) {
        const fields = { name: v.name, price: v.price, sortOrder: v.sortOrder };
        if (variantIds.has(v.id)) await tx.dishVariant.update({ where: { id: v.id }, data: fields });
        else await tx.dishVariant.create({ data: { ...fields, dishId } });
      }
      for (const a of addOns) {
        const fields = { name: a.name, price: a.price, sortOrder: a.sortOrder };
        if (addOnIds.has(a.id)) await tx.dishAddOn.update({ where: { id: a.id }, data: fields });
        else await tx.dishAddOn.create({ data: { ...fields, dishId } });
      }
    });
  });
}

export async function setDishStatus(id: string, status: string) {
  return run(async () => {
    if (!DISH_STATUSES.includes(status as (typeof DISH_STATUSES)[number])) throw new UserError("Unknown status.");
    await prisma.dish.update({ where: { id }, data: { status: status as (typeof DISH_STATUSES)[number] } });
  });
}

/** One-click "In stock / Sold out" switch. */
export async function setDishInStock(id: string, inStock: boolean) {
  return run(async () => {
    await prisma.dish.update({ where: { id }, data: { status: inStock ? "AVAILABLE" : "SOLD_OUT" } });
  });
}

export async function setDishFlag(id: string, flag: "featured" | "dailySpecial" | "active", value: boolean) {
  return run(async () => {
    if (!["featured", "dailySpecial", "active"].includes(flag)) throw new UserError("Unknown setting.");
    await prisma.dish.update({ where: { id }, data: { [flag]: value } });
  });
}

export async function deleteDish(id: string) {
  return run(async () => {
    await prisma.dish.delete({ where: { id } }); // past orders keep their item names
  });
}

// ───────────── Training & catering packages ─────────────

export async function saveService(id: string | null, fd: FormData) {
  return run(async () => {
    const title = required(fd, "title", "Title", 100);
    const type: "CATERING" | "TRAINING" = text(fd, "type") === "CATERING" ? "CATERING" : "TRAINING";
    const priceText = text(fd, "price", 20);

    const cohortDates = lines(text(fd, "cohortDates", 600)).map((line) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(line)) throw new UserError(`"${line}" is not a valid date. Use the format 2026-03-14.`);
      const date = new Date(`${line}T12:00:00Z`);
      if (Number.isNaN(date.getTime())) throw new UserError(`"${line}" is not a valid date.`);
      return date;
    });

    const data = {
      type,
      title,
      summary: text(fd, "summary", 300),
      image: imageUrl(fd, "image"),
      price: priceText ? price(priceText, "this package") : null,
      priceNote: nullable(fd, "priceNote", 40),
      duration: nullable(fd, "duration", 60),
      skillLevel: nullable(fd, "skillLevel", 60),
      format: nullable(fd, "format", 60),
      items: lines(text(fd, "items", 3000)).map((l) => l.slice(0, 200)),
      cohortDates: type === "TRAINING" ? cohortDates : [],
      active: checked(fd, "active"),
      sortOrder: int(fd, "sortOrder"),
    };

    if (id) {
      await prisma.servicePackage.update({ where: { id }, data });
    } else {
      const slug = await uniqueSlug(title, async (s) => Boolean(await prisma.servicePackage.findUnique({ where: { slug: s } })));
      await prisma.servicePackage.create({ data: { ...data, slug } });
    }
  });
}

export async function setServiceActive(id: string, active: boolean) {
  return run(async () => {
    await prisma.servicePackage.update({ where: { id }, data: { active } });
  });
}

export async function deleteService(id: string) {
  return run(async () => {
    await prisma.servicePackage.delete({ where: { id } });
  });
}

// ───────────── Orders ─────────────

export async function setOrderStatus(id: string, status: string) {
  return run(async () => {
    if (!ORDER_STATUSES.includes(status as (typeof ORDER_STATUSES)[number])) throw new UserError("Unknown status.");
    await prisma.order.update({ where: { id }, data: { status: status as (typeof ORDER_STATUSES)[number] } });
  });
}

/** Sets the delivery fee on an order whose fee was "confirmed on WhatsApp", and updates the total. */
export async function setOrderDeliveryFee(id: string, fd: FormData) {
  return run(async () => {
    const fee = price(fd.get("fee"), "the delivery fee");
    const order = await prisma.order.findUniqueOrThrow({ where: { id }, select: { subtotal: true, fulfilment: true } });
    if (order.fulfilment !== "DELIVERY") throw new UserError("This order is for pickup.");
    await prisma.order.update({ where: { id }, data: { deliveryFee: fee, deliveryNote: null, total: order.subtotal + fee } });
  });
}

export async function setOrderPaid(id: string, paid: boolean) {
  return run(async () => {
    const order = await prisma.order.findUniqueOrThrow({ where: { id }, select: { status: true } });
    await prisma.order.update({
      where: { id },
      data: {
        paymentStatus: paid ? "PAID" : "UNPAID",
        // Marking a pending order as paid also confirms it.
        status: paid && order.status === "PENDING" ? "CONFIRMED" : order.status,
      },
    });
  });
}

// ───────────── Bookings ─────────────

export async function setBookingStatus(id: string, status: string) {
  return run(async () => {
    if (!BOOKING_STATUSES.includes(status as (typeof BOOKING_STATUSES)[number])) throw new UserError("Unknown status.");
    await prisma.booking.update({ where: { id }, data: { status: status as (typeof BOOKING_STATUSES)[number] } });
  });
}

export async function saveBookingDeposit(id: string, fd: FormData) {
  return run(async () => {
    const amount = text(fd, "depositAmount", 20);
    await prisma.booking.update({
      where: { id },
      data: { depositAmount: amount ? price(amount, "the deposit") : null, depositPaid: checked(fd, "depositPaid") },
    });
  });
}

// ───────────── Settings ─────────────

export async function saveSettings(fd: FormData) {
  return run(async () => {
    const whatsappNumber = text(fd, "whatsappNumber", 20).replace(/\D/g, "");
    if (whatsappNumber.length < 8) {
      throw new UserError("Enter the WhatsApp number in international format, digits only — e.g. 2348031234567.");
    }
    const currency = text(fd, "currency");
    if (!["NGN", "USD", "GBP"].includes(currency)) throw new UserError("Choose a currency.");
    const provider = text(fd, "onlineProvider");
    if (!["PAYSTACK", "FLUTTERWAVE", "STRIPE"].includes(provider)) throw new UserError("Choose a payment provider.");
    const deliveryEnabled = checked(fd, "deliveryEnabled");
    const pickupEnabled = checked(fd, "pickupEnabled");
    if (!deliveryEnabled && !pickupEnabled) throw new UserError("Keep at least one of delivery or pickup switched on.");

    const data = {
      brandName: required(fd, "brandName", "Brand name", 60),
      tagline: text(fd, "tagline", 140),
      heroEyebrow: text(fd, "heroEyebrow", 80),
      heroHeadline: required(fd, "heroHeadline", "Hero headline", 140),
      heroSubheadline: text(fd, "heroSubheadline", 300),
      heroImage: imageUrl(fd, "heroImage"),
      heroDishId: nullable(fd, "heroDishId", 64),
      chefName: text(fd, "chefName", 60),
      chefTitle: text(fd, "chefTitle", 60),
      chefImage: imageUrl(fd, "chefImage"),
      aboutTitle: text(fd, "aboutTitle", 120),
      aboutBody: text(fd, "aboutBody", 3000),
      philosophy: text(fd, "philosophy", 300),
      badges: lines(text(fd, "badges", 600)).map((b) => b.slice(0, 60)).slice(0, 8),
      whatsappNumber,
      countryCode: text(fd, "countryCode", 4).replace(/\D/g, "") || "234",
      phone: nullable(fd, "phone", 30),
      email: nullable(fd, "email", 120),
      address: nullable(fd, "address", 200),
      openingHours: nullable(fd, "openingHours", 120),
      instagram: nullable(fd, "instagram", 200),
      facebook: nullable(fd, "facebook", 200),
      tiktok: nullable(fd, "tiktok", 200),
      twitter: nullable(fd, "twitter", 200),
      currency: currency as "NGN" | "USD" | "GBP",
      deliveryEnabled,
      pickupEnabled,
      pickupAddress: nullable(fd, "pickupAddress", 200),
      orderNotice: nullable(fd, "orderNotice", 240),
      bankTransferEnabled: checked(fd, "bankTransferEnabled"),
      payOnDeliveryEnabled: checked(fd, "payOnDeliveryEnabled"),
      onlinePaymentEnabled: checked(fd, "onlinePaymentEnabled"),
      onlineProvider: provider as "PAYSTACK" | "FLUTTERWAVE" | "STRIPE",
      bankName: nullable(fd, "bankName", 80),
      bankAccountName: nullable(fd, "bankAccountName", 120),
      bankAccountNumber: nullable(fd, "bankAccountNumber", 40),
      bookingDepositNote: nullable(fd, "bookingDepositNote", 400),
      notifyEmails: emailList(fd, "notifyEmails"),
    };

    await prisma.siteSettings.upsert({ where: { id: "site" }, update: data, create: { id: "site", ...data } });
  }, "owner");
}

export async function saveZone(id: string | null, fd: FormData) {
  return run(async () => {
    const data = {
      name: required(fd, "name", "Area name", 80),
      fee: price(fd.get("fee") || "0", "the delivery fee"),
      feeNote: nullable(fd, "feeNote", 60),
      sortOrder: int(fd, "sortOrder"),
      active: id ? checked(fd, "active") : true,
    };
    if (id) await prisma.deliveryZone.update({ where: { id }, data });
    else await prisma.deliveryZone.create({ data });
  }, "owner");
}

export async function deleteZone(id: string) {
  return run(async () => {
    await prisma.deliveryZone.delete({ where: { id } });
  }, "owner");
}

// ───────────── Testimonials & gallery ─────────────

export async function saveTestimonial(id: string | null, fd: FormData) {
  return run(async () => {
    const data = {
      name: required(fd, "name", "Customer name", 60),
      role: nullable(fd, "role", 80),
      quote: required(fd, "quote", "The testimonial", 500),
      rating: Math.max(1, Math.min(5, int(fd, "rating", 5))),
      active: id ? checked(fd, "active") : true,
    };
    if (id) await prisma.testimonial.update({ where: { id }, data });
    else await prisma.testimonial.create({ data });
  });
}

export async function deleteTestimonial(id: string) {
  return run(async () => {
    await prisma.testimonial.delete({ where: { id } });
  });
}

export async function addGalleryImage(fd: FormData) {
  return run(async () => {
    const url = imageUrl(fd, "url");
    if (!url) throw new UserError("Upload a photo or paste an image link first.");
    await prisma.galleryImage.create({
      data: { url, caption: nullable(fd, "caption", 120), tag: nullable(fd, "tag", 30), sortOrder: int(fd, "sortOrder") },
    });
  });
}

export async function deleteGalleryImage(id: string) {
  return run(async () => {
    await prisma.galleryImage.delete({ where: { id } });
  });
}
