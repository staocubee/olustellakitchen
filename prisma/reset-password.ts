/**
 * Emergency password reset, for when the owner is locked out and email reset
 * links are not set up.
 *
 *   npm run admin:reset                     → resets the owner (ADMIN_EMAIL, or the only owner)
 *   npm run admin:reset -- staff@email.com  → resets that account
 *
 * It prints a new temporary password once. Sign in with it, then change it
 * under Admin → Account. Everyone signed in to that account is signed out.
 */
import { randomBytes } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const wanted = (process.argv[2] ?? process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();

  let user = wanted ? await prisma.user.findUnique({ where: { email: wanted } }) : null;
  if (!user && !process.argv[2]) {
    const owners = await prisma.user.findMany({ where: { role: "ADMIN" } });
    if (owners.length === 1) user = owners[0];
  }
  if (!user) {
    const all = await prisma.user.findMany({ select: { email: true, role: true }, orderBy: { createdAt: "asc" } });
    console.error(wanted ? `No account found for "${wanted}".` : "Say which account to reset: npm run admin:reset -- you@example.com");
    console.error("Accounts:", all.map((u) => `${u.email} (${u.role === "ADMIN" ? "owner" : "staff"})`).join(", ") || "none — run `npm run db:seed` first");
    process.exit(1);
  }

  const password = randomBytes(12).toString("base64url"); // 16 characters
  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await bcrypt.hash(password, 12), sessionVersion: { increment: 1 } },
    }),
    prisma.passwordResetToken.deleteMany({ where: { userId: user.id } }),
  ]);

  console.log(`\nPassword reset for ${user.email}`);
  console.log(`Temporary password: ${password}`);
  console.log("Sign in at /login, then change it under Admin → Account.\n");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
