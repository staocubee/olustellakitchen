import type { Metadata } from "next";
import { createHash } from "node:crypto";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { ResetPasswordForm } from "@/components/admin/reset-forms";

// "no-referrer" keeps the token in the URL from leaking to any other site.
export const metadata: Metadata = { title: "Choose a new password", robots: { index: false }, referrer: "no-referrer" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  // Check the link up front so nobody types a new password into a dead link.
  const record = token
    ? await prisma.passwordResetToken.findUnique({ where: { tokenHash: createHash("sha256").update(token).digest("hex") } })
    : null;
  const valid = Boolean(record && !record.usedAt && record.expiresAt > new Date());
  return (
    <div className="grain flex min-h-dvh items-center justify-center bg-charcoal px-5 py-12">
      <div className="w-full max-w-sm rounded-2xl bg-background p-7 shadow-lift">
        <p className="eyebrow">Kitchen admin</p>
        <h1 className="mt-2 text-3xl font-medium">Choose a new password</h1>
        {token && valid ? (
          <ResetPasswordForm token={token} />
        ) : (
          <p className="mt-4 text-sm text-muted-foreground">
            {token ? "This link has expired or has already been used." : "This link is missing its reset code."}{" "}
            <Link href="/forgot-password" className="font-medium text-terracotta underline-offset-4 hover:underline">
              Request a new one
            </Link>
            .
          </p>
        )}
      </div>
    </div>
  );
}
