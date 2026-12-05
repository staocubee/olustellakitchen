import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { getSettings, toPublicSettings } from "@/lib/settings";
import { formatMoney } from "@/lib/money";
import { buildBookingMessage, waLink } from "@/lib/whatsapp";
import { BOOKING_STATUS_LABELS, STATUS_TONE } from "@/lib/constants";
import { cn, formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { BankDetails } from "@/components/site/bank-details";
import { ReceiptUpload, WhatsAppLaunch } from "@/components/site/confirmation";

export const metadata: Metadata = { title: "Your booking", robots: { index: false } };

export default async function BookingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ wa?: string }>;
}) {
  const [{ id }, query, settings] = await Promise.all([params, searchParams, getSettings()]);
  const booking = await prisma.booking.findUnique({ where: { id } });
  if (!booking) notFound();

  const pub = toPublicSettings(settings);
  const waUrl = waLink(settings.whatsappNumber, buildBookingMessage(booking, settings.brandName), settings.countryCode);
  const pending = booking.status === "PENDING";
  const training = booking.type === "TRAINING";

  const rows: [string, string | null][] = training
    ? [
        ["Course", booking.packageTitle],
        ["Preferred start", booking.eventDate ? formatDate(booking.eventDate) : "To be agreed"],
        ["Participants", booking.guestCount ? String(booking.guestCount) : null],
      ]
    : [
        ["Service", booking.serviceKind],
        ["Package", booking.packageTitle],
        ["Occasion", booking.eventType],
        ["Date", booking.eventDate ? formatDate(booking.eventDate) : null],
        ["Guests", booking.guestCount ? String(booking.guestCount) : null],
        ["Location", booking.location],
        ["Cuisine", booking.cuisine],
        ["Estimated budget", booking.budget ? formatMoney(booking.budget, booking.currency) : null],
      ];

  return (
    <div className="container max-w-3xl pb-24 pt-10 md:pt-14">
      <div className="flex items-start gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
          <CheckCircle2 className="h-6 w-6" />
        </span>
        <div>
          <p className="eyebrow">Booking {booking.reference}</p>
          <h1 className="mt-2 text-3xl font-medium sm:text-4xl">
            {pending ? "Request saved — one last step." : `Thank you, ${booking.customerName.split(" ")[0]}.`}
          </h1>
          <span className={cn("mt-3 inline-flex rounded-full border px-3 py-1 text-xs font-semibold", STATUS_TONE[booking.status])}>
            {BOOKING_STATUS_LABELS[booking.status]}
          </span>
        </div>
      </div>

      <section className="mt-8 rounded-2xl border border-charcoal/10 bg-card p-5 shadow-soft sm:p-6">
        <h2 className="text-xl font-medium">
          {pending ? "Send your request on WhatsApp" : "Need to reach us about this booking?"}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {pending
            ? `Tap the button and press send — everything is typed out for you. We'll reply to confirm availability${training ? " and your place" : " and agree a quote"}.`
            : "Tap the button to open our WhatsApp chat with your booking details."}
        </p>
        <div className="mt-5">
          <WhatsAppLaunch url={waUrl} auto={query.wa === "1" && pending} label={pending ? "Send request on WhatsApp" : "Open WhatsApp chat"} />
        </div>

        {!booking.depositPaid && booking.status !== "CANCELLED" && settings.bankTransferEnabled && (
          <div className="mt-6 space-y-4 border-t border-charcoal/10 pt-6">
            <div>
              <h3 className="font-sans text-sm font-semibold tracking-normal">Commitment deposit</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {settings.bookingDepositNote ||
                  "A deposit secures your date once we have confirmed availability. Please wait for our confirmation on WhatsApp before paying."}
              </p>
            </div>
            <BankDetails
              settings={settings}
              reference={booking.reference}
              amount={booking.depositAmount ? formatMoney(booking.depositAmount, booking.currency) : undefined}
            />
            {pub.uploadsEnabled && <ReceiptUpload kind="booking" id={booking.id} hasReceipt={Boolean(booking.receiptUrl)} />}
          </div>
        )}
      </section>

      <section className="mt-6 rounded-2xl border border-charcoal/10 bg-card p-5 shadow-soft sm:p-6">
        <h2 className="text-xl font-medium">Your request</h2>
        <dl className="mt-3 divide-y divide-charcoal/10 text-sm">
          {rows
            .filter((row): row is [string, string] => Boolean(row[1]))
            .map(([label, value]) => (
              <div key={label} className="flex justify-between gap-6 py-2.5">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="text-right font-medium">{value}</dd>
              </div>
            ))}
          <div className="flex justify-between gap-6 py-2.5">
            <dt className="text-muted-foreground">Contact</dt>
            <dd className="text-right font-medium">
              {booking.customerName} · {booking.phone}
            </dd>
          </div>
        </dl>
        {booking.message && <p className="mt-4 rounded-lg bg-cream-deep/60 p-3 text-sm italic text-charcoal/80">“{booking.message}”</p>}
      </section>

      <div className="mt-8 text-center">
        <Button asChild variant="ghost">
          <Link href="/services">Back to training & catering</Link>
        </Button>
      </div>
    </div>
  );
}
