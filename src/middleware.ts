import NextAuth from "next-auth";
import { authConfig } from "@/auth.config";

// Role check lives in authConfig.callbacks.authorized — anyone without an
// ADMIN / STAFF session is redirected to /login.
export default NextAuth(authConfig).auth;

export const config = {
  matcher: ["/admin/:path*"],
};
