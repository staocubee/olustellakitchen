import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getStaff } from "@/auth";
import { prisma } from "@/lib/db";

// Photos are shrunk in the browser before they get here (usually 100–400 KB),
// so this limit is generous. It also keeps us under Vercel's 4.5 MB request cap.
const MAX_BYTES = 4 * 1024 * 1024;
const RECEIPT_WINDOW_DAYS = 60;

/** Identifies the image type from its first bytes — the browser-supplied type is not trusted. */
function sniff(bytes: Uint8Array): "image/jpeg" | "image/png" | "image/webp" | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}

/**
 * Stores an uploaded photo in the database (used when Cloudinary is not connected).
 *
 *   purpose=media                      team members only → returns { url: "/media/<id>" }
 *   purpose=receipt + kind + id        public, but only for an existing recent order/booking;
 *                                      the receipt is attached to it and replaces any earlier one,
 *                                      so a visitor can never store more than one file per order.
 */
export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!form || !(file instanceof File)) return NextResponse.json({ error: "No file received." }, { status: 400 });
  if (file.size === 0 || file.size > MAX_BYTES) {
    return NextResponse.json({ error: "That photo is too large. Please try a smaller one." }, { status: 413 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const mimeType = sniff(bytes);
  if (!mimeType) return NextResponse.json({ error: "Please upload a JPG, PNG or WebP image." }, { status: 415 });

  const purpose = form.get("purpose") === "media" ? "media" : "receipt";

  if (purpose === "media") {
    if (!(await getStaff())) return NextResponse.json({ error: "Not authorised" }, { status: 401 });
    const saved = await prisma.mediaFile.create({
      data: { purpose, mimeType, size: bytes.length, data: bytes },
      select: { id: true },
    });
    return NextResponse.json({ url: `/media/${saved.id}` });
  }

  // Receipt
  const kind = form.get("kind") === "booking" ? "booking" : "order";
  const id = String(form.get("id") ?? "");
  const since = new Date(Date.now() - RECEIPT_WINDOW_DAYS * 86_400_000);
  const record =
    kind === "order"
      ? await prisma.order.findFirst({ where: { id, createdAt: { gte: since } }, select: { id: true, receiptUrl: true } })
      : await prisma.booking.findFirst({ where: { id, createdAt: { gte: since } }, select: { id: true, receiptUrl: true } });
  if (!record) return NextResponse.json({ error: "We couldn't find that order." }, { status: 404 });

  const saved = await prisma.mediaFile.create({
    data: { purpose, mimeType, size: bytes.length, data: bytes },
    select: { id: true },
  });
  const url = `/media/${saved.id}`;
  if (kind === "order") await prisma.order.update({ where: { id }, data: { receiptUrl: url } });
  else await prisma.booking.update({ where: { id }, data: { receiptUrl: url } });

  // Remove the receipt this one replaces.
  const previous = /^\/media\/([a-z0-9]+)$/.exec(record.receiptUrl ?? "")?.[1];
  if (previous) await prisma.mediaFile.deleteMany({ where: { id: previous, purpose: "receipt" } });

  revalidatePath("/admin", "layout");
  return NextResponse.json({ url, attached: true });
}
