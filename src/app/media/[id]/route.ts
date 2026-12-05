import { getStaff } from "@/auth";
import { prisma } from "@/lib/db";

/** Serves a photo stored in the database. Site photos are public; payment receipts are staff-only. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-z0-9]{10,40}$/.test(id)) return new Response("Not found", { status: 404 });

  const file = await prisma.mediaFile.findUnique({ where: { id } });
  if (!file) return new Response("Not found", { status: 404 });

  const isReceipt = file.purpose !== "media";
  if (isReceipt && !(await getStaff())) return new Response("Not found", { status: 404 });

  return new Response(new Uint8Array(file.data), {
    headers: {
      "Content-Type": file.mimeType,
      "Content-Length": String(file.size),
      // A file never changes once stored, so browsers and the CDN can keep site photos for a year.
      "Cache-Control": isReceipt ? "private, no-store" : "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": "inline",
    },
  });
}
