import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // The vendor can paste an image URL from anywhere (Cloudinary, Instagram CDN, etc.),
    // so any https host is allowed.
    remotePatterns: [{ protocol: "https", hostname: "**" }],
  },
};

export default nextConfig;
