import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { cache } from "react";
import { z } from "zod";
import { authConfig } from "@/auth.config";
import { prisma } from "@/lib/db";

const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(200),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(raw) {
        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success) return null;
        const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
        if (!user) return null;
        const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
        if (!valid) return null;
        return { id: user.id, email: user.email, name: user.name, role: user.role, sessionVersion: user.sessionVersion };
      },
    }),
  ],
});

export type StaffUser = { id: string; email: string; name: string | null; role: "ADMIN" | "STAFF" };

/**
 * The signed-in team member, checked against the database on every request —
 * so a deleted account, a changed role or a changed password takes effect
 * immediately instead of when the session cookie expires.
 */
export const getStaff = cache(async (): Promise<StaffUser | null> => {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) return null;
  const user = await prisma.user.findUnique({
    where: { id },
    select: { id: true, email: true, name: true, role: true, sessionVersion: true },
  });
  if (!user || user.sessionVersion !== (session.user.sessionVersion ?? 0)) return null;
  return { id: user.id, email: user.email, name: user.name, role: user.role };
});

/** Any team member (owner or staff). Call at the top of admin actions and routes. */
export async function requireStaff() {
  const user = await getStaff();
  if (!user) throw new Error("Not authorised");
  return user;
}

/** Owner only: settings, reports, exports and team management. */
export async function requireOwner() {
  const user = await requireStaff();
  if (user.role !== "ADMIN") throw new Error("Owner only");
  return user;
}
