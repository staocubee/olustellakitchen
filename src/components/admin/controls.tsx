"use client";

import { createContext, useContext, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Loader2, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { SmartImage } from "@/components/smart-image";
import { uploadImage } from "@/lib/upload-client";
import type { ActionResult } from "@/lib/types";
import { cn } from "@/lib/utils";

/* ───────────── Forms ───────────── */

const PendingContext = createContext(false);

/**
 * A <form> wired to a server action: shows a toast with the result and keeps
 * what was typed (React's built-in form actions would reset the fields).
 */
export function AdminForm({
  action,
  children,
  success = "Saved",
  redirectTo,
  resetOnSuccess,
  className,
}: {
  action: (formData: FormData) => Promise<ActionResult>;
  children: React.ReactNode;
  success?: string;
  redirectTo?: string;
  resetOnSuccess?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <form
      className={className}
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const formData = new FormData(form);
        startTransition(async () => {
          const result = await action(formData);
          if (!result.ok) {
            toast.error(result.error);
            return;
          }
          toast.success(success);
          if (resetOnSuccess) form.reset();
          if (redirectTo) router.push(redirectTo);
        });
      }}
    >
      <PendingContext.Provider value={pending}>{children}</PendingContext.Provider>
    </form>
  );
}

export function SubmitButton({ children, ...props }: ButtonProps) {
  const pending = useContext(PendingContext);
  return (
    <Button type="submit" disabled={pending} {...props}>
      {pending && <Loader2 className="animate-spin" />}
      {children}
    </Button>
  );
}

/* ───────────── One-tap controls ───────────── */

export function ActionSelect({
  value,
  options,
  action,
  label,
  className,
}: {
  value: string;
  options: { value: string; label: string }[];
  action: (value: string) => Promise<ActionResult>;
  label: string;
  className?: string;
}) {
  const [pending, startTransition] = useTransition();
  const [current, setCurrent] = useState(value);

  return (
    <Select
      aria-label={label}
      value={current}
      disabled={pending}
      className={cn("h-9 w-auto min-w-0 py-0 text-[0.8rem] font-semibold", className)}
      onChange={(event) => {
        const next = event.target.value;
        const previous = current;
        setCurrent(next);
        startTransition(async () => {
          const result = await action(next);
          if (!result.ok) {
            setCurrent(previous);
            toast.error(result.error);
          } else {
            toast.success("Updated");
          }
        });
      }}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </Select>
  );
}

export function ActionSwitch({
  checked,
  action,
  label,
  onLabel,
  offLabel,
}: {
  checked: boolean;
  action: (checked: boolean) => Promise<ActionResult>;
  label: string;
  onLabel?: string;
  offLabel?: string;
}) {
  const [pending, startTransition] = useTransition();
  const [on, setOn] = useState(checked);

  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold">
      <Switch
        aria-label={label}
        checked={on}
        disabled={pending}
        onCheckedChange={(next) => {
          setOn(next);
          startTransition(async () => {
            const result = await action(next);
            if (!result.ok) {
              setOn(!next);
              toast.error(result.error);
            }
          });
        }}
      />
      {(onLabel || offLabel) && <span className={on ? "text-emerald-700" : "text-stone-500"}>{on ? onLabel : offLabel}</span>}
    </label>
  );
}

export function DeleteButton({
  action,
  confirm,
  label = "Delete",
  redirectTo,
  iconOnly,
}: {
  action: () => Promise<ActionResult>;
  confirm: string;
  label?: string;
  redirectTo?: string;
  iconOnly?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      variant="ghost"
      size={iconOnly ? "icon-sm" : "sm"}
      disabled={pending}
      aria-label={label}
      className="text-red-600 hover:bg-red-50 hover:text-red-700"
      onClick={() => {
        if (!window.confirm(confirm)) return;
        startTransition(async () => {
          const result = await action();
          if (!result.ok) {
            toast.error(result.error);
            return;
          }
          toast.success("Deleted");
          if (redirectTo) router.push(redirectTo);
        });
      }}
    >
      {pending ? <Loader2 className="animate-spin" /> : <Trash2 />}
      {!iconOnly && label}
    </Button>
  );
}

/* ───────────── Image picker ───────────── */

/**
 * Upload a photo from the phone/laptop or paste
 * an image link. Submits the final URL under `name`.
 */
export function ImageField({
  name,
  defaultValue,
  uploadsEnabled,
  aspect = "aspect-[4/3]",
}: {
  name: string;
  defaultValue?: string | null;
  uploadsEnabled: boolean;
  aspect?: string;
}) {
  const [url, setUrl] = useState(defaultValue ?? "");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      setUrl((await uploadImage(file, "media")).url);
      toast.success("Photo uploaded — remember to save.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The upload failed.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
      <div className={cn("relative w-full shrink-0 overflow-hidden rounded-lg border border-charcoal/10 bg-cream-deep sm:w-40", aspect)}>
        {/* key forces a fresh attempt when the URL changes after a failed load */}
        <SmartImage key={url} src={url || null} alt="Preview" sizes="320px" />
        {url && (
          <button
            type="button"
            onClick={() => setUrl("")}
            aria-label="Remove image"
            className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-charcoal/80 text-cream hover:bg-charcoal"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        {uploadsEnabled && (
          <>
            <input ref={fileRef} type="file" accept="image/*" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
            <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => fileRef.current?.click()}>
              {busy ? <Loader2 className="animate-spin" /> : <ImagePlus />}
              {busy ? "Uploading…" : "Upload a photo"}
            </Button>
          </>
        )}
        <Input
          name={name}
          value={url}
          onChange={(e) => setUrl(e.target.value.trim())}
          placeholder="…or paste an image link (https://…)"
          inputMode="url"
          aria-label="Image link"
        />
        {!uploadsEnabled && (
          <p className="text-xs leading-relaxed text-muted-foreground">
            Paste an image link.
          </p>
        )}
      </div>
    </div>
  );
}

/* ───────────── Checkbox styled as a toggle (plain form field) ───────────── */

export function ToggleField({
  name,
  label,
  hint,
  defaultChecked,
}: {
  name: string;
  label: string;
  hint?: string;
  defaultChecked?: boolean;
}) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 rounded-lg border border-charcoal/10 bg-white/60 px-4 py-3">
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        {hint && <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{hint}</span>}
      </span>
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="peer sr-only" />
      <span
        aria-hidden
        className="relative mt-0.5 h-6 w-11 shrink-0 rounded-full bg-stone-300 transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:bg-whatsapp peer-checked:after:translate-x-5 peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2"
      />
    </label>
  );
}
