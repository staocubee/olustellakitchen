import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "@/components/admin/reset-forms";

export const metadata: Metadata = { title: "Forgot password", robots: { index: false } };

export default function ForgotPasswordPage() {
  return (
    <div className="grain flex min-h-dvh items-center justify-center bg-charcoal px-5 py-12">
      <div className="w-full max-w-sm rounded-2xl bg-background p-7 shadow-lift">
        <p className="eyebrow">Kitchen admin</p>
        <h1 className="mt-2 text-3xl font-medium">Forgot your password?</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">Enter the email you sign in with and we&apos;ll send you a link to choose a new one.</p>
        <ForgotPasswordForm />
        <Link href="/login" className="mt-6 block text-center text-sm text-muted-foreground underline-offset-4 hover:underline">
          ← Back to sign in
        </Link>
      </div>
    </div>
  );
}
