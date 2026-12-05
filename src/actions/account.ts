"use server";

import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireOwner, requireStaff } from "@/auth";
import { prisma } from "@/lib/db";
import { emailConfigured, emailLayout, escapeHtml, sendEmail, siteUrl } from "@/lib/email";
import type { ActionResult } from "@/lib/types";

const MIN_PASSWORD = 10;
const RESET_TTL_MINUTES = 60;

const fail = (error: string): ActionResult => ({ ok: false, error });
const done: ActionResult = { ok: true, data: null };

function guard(error: unknown): ActionResult {
  if (error instanceof Error && error.message === "Owner only") return fail("Only the owner can manage the team.");
  if (error instanceof Error && error.message === "Not authorised") return fail("Your session has expired. Please sign in again.");
  console.error("Account action failed", error);
  return fail("Something went wrong. Please try again.");
}

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

function passwordProblem(password: string) {
  if (password.length < MIN_PASSWORD) return `Choose a password of at least ${MIN_PASSWORD} characters.`;
  if (password.length > 200) return "That password is too long.";
  return null;
}

/* ───────────── Your own password ───────────── */

/** Changing your password signs out every device, including this one. */
export async function changePassword(fd: FormData): Promise<ActionResult> {
  try {
    const me = await requireStaff();
    const current = String(fd.get("currentPassword") ?? "");
    const next = String(fd.get("newPassword") ?? "");
    const problem = passwordProblem(next);
    if (problem) return fail(problem);
    const user = await prisma.user.findUnique({ where: { id: me.id } });
    if (!user || !(await bcrypt.compare(current, user.passwordHash))) return fail("Your current password is not correct.");
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await bcrypt.hash(next, 12), sessionVersion: { increment: 1 } },
    });
    return done;
  } catch (error) {
    return guard(error);
  }
}

/* ───────────── Team (owner only) ───────────── */

const newUserSchema = z.object({
  name: z.string().trim().min(2, "Enter their name.").max(60),
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(120),
  role: z.enum(["ADMIN", "STAFF"]),
  password: z.string(),
});

export async function createTeamMember(fd: FormData): Promise<ActionResult> {
  try {
    await requireOwner();
    const parsed = newUserSchema.safeParse({
      name: fd.get("name"),
      email: fd.get("email"),
      role: fd.get("role"),
      password: fd.get("password"),
    });
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Please check the details.");
    const problem = passwordProblem(parsed.data.password);
    if (problem) return fail(problem);
    if (await prisma.user.findUnique({ where: { email: parsed.data.email } })) {
      return fail("Someone with that email already has an account.");
    }
    await prisma.user.create({
      data: {
        name: parsed.data.name,
        email: parsed.data.email,
        role: parsed.data.role,
        passwordHash: await bcrypt.hash(parsed.data.password, 12),
      },
    });
    revalidatePath("/admin/account");
    return done;
  } catch (error) {
    return guard(error);
  }
}

/** True when `userId` is the only owner left — that account must not be demoted or deleted. */
async function isLastOwner(userId: string) {
  const owners = await prisma.user.findMany({ where: { role: "ADMIN" }, select: { id: true } });
  return owners.length === 1 && owners[0].id === userId;
}

export async function setTeamRole(userId: string, role: string): Promise<ActionResult> {
  try {
    await requireOwner();
    if (role !== "ADMIN" && role !== "STAFF") return fail("Unknown role.");
    if (role === "STAFF" && (await isLastOwner(userId))) {
      return fail("There must always be at least one owner. Make someone else an owner first.");
    }
    await prisma.user.update({ where: { id: userId }, data: { role } });
    revalidatePath("/admin/account");
    return done;
  } catch (error) {
    return guard(error);
  }
}

/** The owner sets a new password for a team member who is locked out. */
export async function setTeamPassword(userId: string, fd: FormData): Promise<ActionResult> {
  try {
    const me = await requireOwner();
    if (userId === me.id) return fail("Use “Change your password” for your own account.");
    const next = String(fd.get("newPassword") ?? "");
    const problem = passwordProblem(next);
    if (problem) return fail(problem);
    await prisma.user.update({
      where: { id: userId },
      data: { passwordHash: await bcrypt.hash(next, 12), sessionVersion: { increment: 1 } },
    });
    return done;
  } catch (error) {
    return guard(error);
  }
}

export async function deleteTeamMember(userId: string): Promise<ActionResult> {
  try {
    const me = await requireOwner();
    if (userId === me.id) return fail("You can't delete your own account.");
    if (await isLastOwner(userId)) return fail("There must always be at least one owner.");
    await prisma.user.delete({ where: { id: userId } });
    revalidatePath("/admin/account");
    return done;
  } catch (error) {
    return guard(error);
  }
}

/* ───────────── Forgot password (public) ───────────── */

export type ResetState = { ok?: boolean; error?: string; message?: string };

/**
 * Emails a one-hour reset link. The reply is the same whether or not the
 * address belongs to an account, so the form can't be used to discover logins.
 */
export async function requestPasswordReset(_previous: ResetState, fd: FormData): Promise<ResetState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Enter your email address." };
  if (!emailConfigured()) {
    return { error: "Password reset by email isn't set up on this site yet. Ask the account owner to reset your password from Admin → Account." };
  }
  const message = "If that email belongs to an account, a reset link is on its way. It works for one hour.";

  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return { ok: true, message };

    // At most three links per account per hour.
    const recent = await prisma.passwordResetToken.count({
      where: { userId: user.id, createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) } },
    });
    if (recent >= 3) return { ok: true, message };

    const token = randomBytes(32).toString("base64url");
    await prisma.passwordResetToken.create({
      data: { tokenHash: hashToken(token), userId: user.id, expiresAt: new Date(Date.now() + RESET_TTL_MINUTES * 60 * 1000) },
    });
    const link = `${siteUrl()}/reset-password?token=${token}`;
    await sendEmail({
      to: user.email,
      subject: "Reset your admin password",
      text: `Someone asked to reset the password for your kitchen admin account.\n\nOpen this link within one hour to choose a new password:\n${link}\n\nIf this wasn't you, ignore this email — your password stays the same.`,
      html: emailLayout(
        "Reset your password",
        `<p style="margin:0 0 12px">Someone asked to reset the password for your kitchen admin account (${escapeHtml(user.email)}).</p>
         <p style="margin:0">The button below works for one hour. If this wasn't you, ignore this email — your password stays the same.</p>`,
        { label: "Choose a new password", href: link },
      ),
    });
    return { ok: true, message };
  } catch (error) {
    console.error("requestPasswordReset failed", error);
    return { error: "Something went wrong. Please try again." };
  }
}

export async function resetPassword(_previous: ResetState, fd: FormData): Promise<ResetState> {
  const token = String(fd.get("token") ?? "");
  const password = String(fd.get("password") ?? "");
  const problem = passwordProblem(password);
  if (problem) return { error: problem };
  if (password !== String(fd.get("confirm") ?? "")) return { error: "The two passwords don't match." };

  try {
    const record = token ? await prisma.passwordResetToken.findUnique({ where: { tokenHash: hashToken(token) } }) : null;
    if (!record || record.usedAt || record.expiresAt < new Date()) {
      return { error: "This reset link has expired or was already used. Request a new one." };
    }
    await prisma.$transaction([
      prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash: await bcrypt.hash(password, 12), sessionVersion: { increment: 1 } },
      }),
      // One link, one use — and any other outstanding links die with it.
      prisma.passwordResetToken.deleteMany({ where: { userId: record.userId } }),
    ]);
    return { ok: true, message: "Your password has been changed. You can sign in now." };
  } catch (error) {
    console.error("resetPassword failed", error);
    return { error: "Something went wrong. Please try again." };
  }
}
