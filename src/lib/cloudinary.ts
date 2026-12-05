import { createHash } from "node:crypto";

type CloudinaryConfig = { cloudName: string; apiKey: string; apiSecret: string };

/** Parses CLOUDINARY_URL = cloudinary://API_KEY:API_SECRET@CLOUD_NAME */
export function getCloudinaryConfig(): CloudinaryConfig | null {
  const raw = process.env.CLOUDINARY_URL?.trim();
  if (!raw) return null;
  const match = /^cloudinary:\/\/([^:]+):([^@]+)@([^/?]+)/.exec(raw);
  if (!match) return null;
  return { apiKey: match[1], apiSecret: match[2], cloudName: match[3] };
}

export function cloudinaryConfigured() {
  return getCloudinaryConfig() !== null;
}

/**
 * Creates the signature for a direct browser → Cloudinary upload. The file never
 * passes through our server, so large phone photos are not limited by Vercel's
 * request-body cap, and the API secret never leaves the server.
 */
export function signUpload(folder: string) {
  const config = getCloudinaryConfig();
  if (!config) return null;
  const params: Record<string, string> = {
    folder,
    timestamp: String(Math.floor(Date.now() / 1000)),
  };
  const toSign = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  const signature = createHash("sha1").update(toSign + config.apiSecret).digest("hex");
  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${config.cloudName}/image/upload`,
    fields: { ...params, api_key: config.apiKey, signature },
  };
}

/** True when the URL points at an image inside our own Cloudinary account. */
export function isOwnCloudinaryUrl(url: string) {
  const config = getCloudinaryConfig();
  if (!config) return false;
  return url.startsWith(`https://res.cloudinary.com/${config.cloudName}/`);
}
