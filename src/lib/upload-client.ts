const MAX_EDGE = 1600;

/**
 * Shrinks a photo in the browser (longest side 1600 px, JPEG). A 6 MB phone
 * photo becomes roughly 200–400 KB: faster to upload on mobile data, quick for
 * customers to load, and small enough to store anywhere.
 */
async function shrink(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.fillStyle = "#ffffff"; // transparent PNGs get a white background instead of black
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
    return blob && blob.size < file.size ? blob : file;
  } catch {
    return file; // unusual format the browser can't decode — send it as it is
  }
}

type ReceiptTarget = { kind: "order" | "booking"; id: string };

/**
 * Uploads an image and returns its URL. Goes straight to Cloudinary when that
 * is connected; otherwise the site stores it itself.
 *
 * `attached` is true when the server has already linked a receipt to its order.
 */
export async function uploadImage(
  file: File,
  purpose: "media" | "receipt",
  receipt?: ReceiptTarget,
): Promise<{ url: string; attached: boolean }> {
  if (!file.type.startsWith("image/")) throw new Error("Please choose an image file.");
  if (file.size > 25 * 1024 * 1024) throw new Error("That photo is too large (max 25 MB).");

  const image = await shrink(file);

  const signRes = await fetch("/api/upload/sign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ purpose }),
  });
  const target = await signRes.json().catch(() => null);
  if (!signRes.ok || !target?.mode) throw new Error(target?.error ?? "Uploads are not available right now.");

  if (target.mode === "cloudinary") {
    const body = new FormData();
    for (const [key, value] of Object.entries(target.fields as Record<string, string>)) body.append(key, value);
    body.append("file", image, "upload.jpg");
    const res = await fetch(target.uploadUrl, { method: "POST", body });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.secure_url) throw new Error(json?.error?.message ?? "The upload failed. Please try again.");
    return { url: json.secure_url as string, attached: false };
  }

  const body = new FormData();
  body.append("purpose", purpose);
  if (receipt) {
    body.append("kind", receipt.kind);
    body.append("id", receipt.id);
  }
  body.append("file", image, "upload.jpg");
  const res = await fetch("/api/upload", { method: "POST", body });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.url) throw new Error(json?.error ?? "The upload failed. Please try again.");
  return { url: json.url as string, attached: Boolean(json.attached) };
}
