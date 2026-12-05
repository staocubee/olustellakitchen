"use client";

import { useState, useTransition } from "react";
import { KeyRound, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { changePassword, setTeamPassword } from "@/actions/account";
import { logout } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/label";

/** Changing your own password signs you out everywhere, so we send you to sign in again. */
export function ChangePasswordForm() {
  const [pending, startTransition] = useTransition();
  return (
    <form
      className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        startTransition(async () => {
          const result = await changePassword(formData);
          if (!result.ok) {
            toast.error(result.error);
            return;
          }
          toast.success("Password changed — please sign in again.");
          await logout();
        });
      }}
    >
      <Field label="Current password" htmlFor="currentPassword">
        <Input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" required />
      </Field>
      <Field label="New password (10+ characters)" htmlFor="newPassword">
        <Input id="newPassword" name="newPassword" type="password" autoComplete="new-password" required minLength={10} />
      </Field>
      <Button type="submit" variant="outline" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />} Update password
      </Button>
    </form>
  );
}

/** Owner sets a new password for a team member who is locked out. */
export function SetPasswordButton({ userId, name }: { userId: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  if (!open) {
    return (
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
        <KeyRound /> Reset password
      </Button>
    );
  }
  return (
    <form
      className="flex w-full flex-wrap items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        startTransition(async () => {
          const result = await setTeamPassword(userId, formData);
          if (!result.ok) {
            toast.error(result.error);
            return;
          }
          toast.success(`New password set for ${name}. Tell them what it is.`);
          setOpen(false);
        });
      }}
    >
      <Input name="newPassword" type="text" autoComplete="off" required minLength={10} placeholder="New password (10+ characters)" aria-label={`New password for ${name}`} className="h-9 min-w-48 flex-1" />
      <Button type="submit" size="sm" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />} Save
      </Button>
      <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
        Cancel
      </Button>
    </form>
  );
}
