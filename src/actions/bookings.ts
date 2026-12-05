"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { withUniqueReference } from "@/lib/reference";
import { toMinor } from "@/lib/money";
import { notifyNewBooking } from "@/lib/notify";
import type { ActionResult } from "@/lib/types";

const optionalText = (max: number) => z.string().trim().max(max).optional();
const optionalDate = z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]).optional();

const bookingSchema = z.object({
  type: z.enum(["TRAINING", "CATERING"]),
  packageId: optionalText(64),
  serviceKind: optionalText(60),
  eventType: optionalText(60),
  customerName: z.string().trim().min(2, "Enter your name").max(80),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[\d\s()-]{7,20}$/, "Enter a valid phone / WhatsApp number"),
  email: z.union([z.literal(""), z.string().trim().email("Enter a valid email")]).optional(),
  eventDate: optionalDate,
  guestCount: z.number().int().min(1).max(5000).optional(),
  location: optionalText(200),
  cuisine: optionalText(300),
  budget: optionalText(20),
  message: optionalText(1000),
});

export type CreateBookingInput = z.input<typeof bookingSchema>;

export async function createBooking(input: CreateBookingInput): Promise<ActionResult<{ bookingId: string }>> {
  const parsed = bookingSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check your details." };
  }
  const data = parsed.data;

  try {
    const settings = await getSettings();

    let packageId: string | null = null;
    let packageTitle: string | null = null;
    if (data.packageId) {
      const pkg = await prisma.servicePackage.findFirst({
        where: { id: data.packageId, active: true, type: data.type },
      });
      if (!pkg) return { ok: false, error: "That package is no longer available." };
      packageId = pkg.id;
      packageTitle = pkg.title;
    }
    if (data.type === "TRAINING" && !packageId) {
      return { ok: false, error: "Choose a course to book." };
    }
    if (data.type === "CATERING" && !data.eventDate) {
      return { ok: false, error: "Choose the date you need us." };
    }

    const booking = await withUniqueReference("BKG", (reference) =>
      prisma.booking.create({
        data: {
          reference,
          type: data.type,
          packageId,
          packageTitle,
          serviceKind: data.serviceKind || null,
          eventType: data.eventType || null,
          customerName: data.customerName,
          phone: data.phone,
          email: data.email || null,
          // Noon UTC keeps the calendar day stable in every timezone.
          eventDate: data.eventDate ? new Date(`${data.eventDate}T12:00:00Z`) : null,
          guestCount: data.guestCount ?? null,
          location: data.location || null,
          cuisine: data.cuisine || null,
          budget: data.budget ? toMinor(data.budget) : null,
          message: data.message || null,
          currency: settings.currency,
        },
        select: { id: true },
      }),
    );

    revalidatePath("/admin", "layout");
    after(() => notifyNewBooking(booking.id));
    return { ok: true, data: { bookingId: booking.id } };
  } catch (error) {
    console.error("createBooking failed", error);
    return { ok: false, error: "We couldn't save your booking. Please try again." };
  }
}
