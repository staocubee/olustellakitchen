import { NextResponse } from "next/server";
import { getStaff } from "@/auth";
import { signUpload } from "@/lib/cloudinary";

/**
 * Tells the browser where an upload should go.
 *   { mode: "cloudinary", uploadUrl, fields }  → upload straight to Cloudinary (CLOUDINARY_URL is set)
 *   { mode: "local" }                          → POST the file to /api/upload (stored in the database)
 *
 *   purpose "media"   → team members only (dish photos, gallery, hero…)
 *   purpose "receipt" → public (customers uploading proof of payment)
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { purpose?: string } | null;
  const purpose = body?.purpose === "media" ? "media" : "receipt";

  if (purpose === "media" && !(await getStaff())) {
    return NextResponse.json({ error: "Not authorised" }, { status: 401 });
  }

  const signed = signUpload(purpose === "media" ? "olustella/media" : "olustella/receipts");
  return NextResponse.json(signed ? { mode: "cloudinary", ...signed } : { mode: "local" });
}
