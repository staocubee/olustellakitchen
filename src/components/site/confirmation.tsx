"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, CheckCircle2, Copy, CreditCard, Loader2, MessageCircle, Upload } from "lucide-react";
import { toast } from "sonner";
import { attachReceipt } from "@/actions/orders";
import { Button } from "@/components/ui/button";
import { uploadImage } from "@/lib/upload-client";

/**
 * The big green button. With `auto`, it also sends the customer to WhatsApp by
 * itself a moment after the page loads (straight after checkout).
 */
export function WhatsAppLaunch({ url, auto, label }: { url: string; auto?: boolean; label: string }) {
  const [launching, setLaunching] = useState(Boolean(auto));
  const fired = useRef(false);

  useEffect(() => {
    if (!auto || fired.current) return;
    fired.current = true;
    // Drop ?wa=1 so pressing Back (or refreshing) doesn't bounce to WhatsApp again.
    window.history.replaceState(null, "", window.location.pathname);
    const timer = window.setTimeout(() => {
      window.location.href = url;
      window.setTimeout(() => setLaunching(false), 2500);
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [auto, url]);

  return (
    <div>
      <Button asChild variant="whatsapp" size="lg" className="w-full sm:w-auto">
        <a href={url} target="_blank" rel="noopener noreferrer">
          <MessageCircle /> {label}
        </a>
      </Button>
      {launching && (
        <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground" role="status">
          <Loader2 className="h-4 w-4 animate-spin" /> Opening WhatsApp… if nothing happens, tap the button.
        </p>
      )}
    </div>
  );
}

export function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1800);
        } catch {
          toast.error("Couldn't copy — press and hold to copy instead.");
        }
      }}
      className="inline-flex h-8 items-center gap-1.5 rounded-full border border-charcoal/15 bg-white/70 px-3 text-xs font-semibold transition hover:border-charcoal"
      aria-label={`Copy ${label}`}
    >
      {copied ? <Check className="h-3.5 w-3.5 text-whatsapp" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

export function ReceiptUpload({
  kind,
  id,
  hasReceipt,
}: {
  kind: "order" | "booking";
  id: string;
  hasReceipt: boolean;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(hasReceipt);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      const uploaded = await uploadImage(file, "receipt", { kind, id });
      if (!uploaded.attached) {
        const result = await attachReceipt({ kind, id, url: uploaded.url });
        if (!result.ok) throw new Error(result.error);
      }
      setDone(true);
      toast.success("Receipt received — thank you!");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The upload failed. Please try again.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <input ref={inputRef} type="file" accept="image/*" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
      <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => inputRef.current?.click()}>
        {busy ? <Loader2 className="animate-spin" /> : <Upload />}
        {busy ? "Uploading…" : done ? "Replace receipt" : "Upload payment receipt"}
      </Button>
      {done && (
        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700">
          <CheckCircle2 className="h-4 w-4" /> Receipt attached
        </span>
      )}
    </div>
  );
}

export function PayOnlineButton({ orderId, label }: { orderId: string; label: string }) {
  const [pending, startTransition] = useTransition();

  function pay() {
    startTransition(async () => {
      try {
        const res = await fetch("/api/payments/initialize", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId }),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || !json?.url) throw new Error(json?.error ?? "Could not start the payment.");
        window.location.href = json.url;
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Could not start the payment.");
      }
    });
  }

  return (
    <Button type="button" variant="terracotta" size="lg" className="w-full sm:w-auto" onClick={pay} disabled={pending}>
      {pending ? <Loader2 className="animate-spin" /> : <CreditCard />} {label}
    </Button>
  );
}
