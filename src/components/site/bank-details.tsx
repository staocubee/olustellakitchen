import type { SiteSettings } from "@prisma/client";
import { Landmark } from "lucide-react";
import { CopyButton } from "@/components/site/confirmation";

/** The vendor's bank account, as saved in Admin → Settings. */
export function BankDetails({
  settings,
  amount,
  reference,
}: {
  settings: SiteSettings;
  amount?: string;
  reference: string;
}) {
  if (!settings.bankAccountNumber) {
    return (
      <p className="text-sm text-muted-foreground">
        We&apos;ll send our account details to you on WhatsApp.
      </p>
    );
  }
  return (
    <div className="rounded-xl border border-charcoal/10 bg-white/60 p-4">
      <p className="flex items-center gap-2 text-sm font-semibold">
        <Landmark className="h-4 w-4 text-terracotta" /> Pay by bank transfer
      </p>
      <dl className="mt-3 space-y-2.5 text-sm">
        {settings.bankName && (
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">Bank</dt>
            <dd className="font-medium">{settings.bankName}</dd>
          </div>
        )}
        {settings.bankAccountName && (
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">Account name</dt>
            <dd className="text-right font-medium">{settings.bankAccountName}</dd>
          </div>
        )}
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted-foreground">Account number</dt>
          <dd className="flex items-center gap-2">
            <span className="font-mono text-base font-semibold tracking-wider">{settings.bankAccountNumber}</span>
            <CopyButton value={settings.bankAccountNumber} label="account number" />
          </dd>
        </div>
        {amount && (
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">Amount</dt>
            <dd className="font-semibold">{amount}</dd>
          </div>
        )}
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted-foreground">Narration / reference</dt>
          <dd className="font-mono font-medium">{reference}</dd>
        </div>
      </dl>
    </div>
  );
}
