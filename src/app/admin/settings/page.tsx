import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { redirect } from "next/navigation";
import { getStaff } from "@/auth";
import { emailConfigured } from "@/lib/email";
import { providerConfigured } from "@/lib/payments";
import { CURRENCIES, toMajorInput, type CurrencyCode } from "@/lib/money";
import { deleteZone, saveSettings, saveZone } from "@/actions/admin";
import { AdminForm, DeleteButton, ImageField, SubmitButton, ToggleField } from "@/components/admin/controls";
import { PageHeader, Panel } from "@/components/admin/page-header";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const me = await getStaff();
  if (me?.role !== "ADMIN") redirect("/admin");

  const [s, zones, dishes] = await Promise.all([
    getSettings(),
    prisma.deliveryZone.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    prisma.dish.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const uploadsEnabled = true;
  const emailReady = emailConfigured();
  const symbol = CURRENCIES[s.currency].symbol;
  const providerReady = providerConfigured(s.onlineProvider);

  return (
    <>
      <PageHeader title="Settings" description="Everything customers see about your business — and how they pay you." />

      <AdminForm action={saveSettings} success="Settings saved" className="space-y-6">
        <Panel title="Brand & home page hero">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Business name" htmlFor="brandName">
              <Input id="brandName" name="brandName" defaultValue={s.brandName} required maxLength={60} />
            </Field>
            <Field label="Tagline" htmlFor="tagline" hint="Shown in the footer and browser tab.">
              <Input id="tagline" name="tagline" defaultValue={s.tagline} maxLength={140} />
            </Field>
            <Field label="Small line above the headline" htmlFor="heroEyebrow" className="sm:col-span-2">
              <Input id="heroEyebrow" name="heroEyebrow" defaultValue={s.heroEyebrow} maxLength={80} />
            </Field>
            <Field label="Headline" htmlFor="heroHeadline" className="sm:col-span-2">
              <Textarea id="heroHeadline" name="heroHeadline" defaultValue={s.heroHeadline} required maxLength={140} className="min-h-[64px]" />
            </Field>
            <Field label="Sub-headline" htmlFor="heroSubheadline" className="sm:col-span-2">
              <Textarea id="heroSubheadline" name="heroSubheadline" defaultValue={s.heroSubheadline} maxLength={300} className="min-h-[72px]" />
            </Field>
            <Field label="Signature dish" htmlFor="heroDishId" className="sm:col-span-2" hint="Previewed on the hero. “Automatic” uses your first featured dish.">
              <Select id="heroDishId" name="heroDishId" defaultValue={s.heroDishId ?? ""}>
                <option value="">Automatic</option>
                {dishes.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </Select>
            </Field>
            <div className="space-y-1.5 sm:col-span-2">
              <p className="text-[0.8rem] font-semibold text-charcoal/80">Hero photo</p>
              <ImageField name="heroImage" defaultValue={s.heroImage} uploadsEnabled={uploadsEnabled} />
              <p className="text-xs text-muted-foreground">Leave empty to use the signature dish&apos;s photo.</p>
            </div>
          </div>
        </Panel>

        <Panel title="About you">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Your name" htmlFor="chefName">
              <Input id="chefName" name="chefName" defaultValue={s.chefName} maxLength={60} />
            </Field>
            <Field label="Your title" htmlFor="chefTitle">
              <Input id="chefTitle" name="chefTitle" defaultValue={s.chefTitle} maxLength={60} />
            </Field>
            <Field label="Section heading" htmlFor="aboutTitle" className="sm:col-span-2">
              <Input id="aboutTitle" name="aboutTitle" defaultValue={s.aboutTitle} maxLength={120} />
            </Field>
            <Field label="Your story" htmlFor="aboutBody" className="sm:col-span-2" hint="Start a new line for a new paragraph.">
              <Textarea id="aboutBody" name="aboutBody" defaultValue={s.aboutBody} maxLength={3000} className="min-h-[180px]" />
            </Field>
            <Field label="Culinary philosophy" htmlFor="philosophy" className="sm:col-span-2" hint="One sentence, shown as a quote.">
              <Textarea id="philosophy" name="philosophy" defaultValue={s.philosophy} maxLength={300} className="min-h-[64px]" />
            </Field>
            <Field label="Hygiene & quality badges" htmlFor="badges" className="sm:col-span-2" hint="One per line (up to 8). Only list certifications you actually hold.">
              <Textarea id="badges" name="badges" defaultValue={s.badges.join("\n")} className="min-h-[110px]" />
            </Field>
            <div className="space-y-1.5 sm:col-span-2">
              <p className="text-[0.8rem] font-semibold text-charcoal/80">Your photo</p>
              <ImageField name="chefImage" defaultValue={s.chefImage} uploadsEnabled={uploadsEnabled} aspect="aspect-[4/5]" />
            </div>
          </div>
        </Panel>

        <Panel title="WhatsApp & contact" description="Orders and bookings are sent to this WhatsApp number.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="WhatsApp business number" htmlFor="whatsappNumber" hint="International format, digits only — e.g. 2348031234567 (no + or leading 0).">
              <Input id="whatsappNumber" name="whatsappNumber" defaultValue={s.whatsappNumber} required inputMode="numeric" maxLength={20} />
            </Field>
            <Field label="Country calling code" htmlFor="countryCode" hint="Used when a customer types a local number like 0803… (234 = Nigeria).">
              <Input id="countryCode" name="countryCode" defaultValue={s.countryCode} inputMode="numeric" maxLength={4} />
            </Field>
            <Field label="Phone (for calls)" htmlFor="phone">
              <Input id="phone" name="phone" defaultValue={s.phone ?? ""} maxLength={30} />
            </Field>
            <Field label="Email" htmlFor="email">
              <Input id="email" name="email" type="email" defaultValue={s.email ?? ""} maxLength={120} />
            </Field>
            <Field label="Address / area" htmlFor="address">
              <Input id="address" name="address" defaultValue={s.address ?? ""} maxLength={200} />
            </Field>
            <Field label="Opening hours" htmlFor="openingHours">
              <Input id="openingHours" name="openingHours" defaultValue={s.openingHours ?? ""} maxLength={120} placeholder="Mon–Sat, 9am–7pm" />
            </Field>
          </div>
        </Panel>

        <Panel title="New-order alerts" description="Get an email the moment an order or booking comes in.">
          <Field
            label="Send alerts to"
            htmlFor="notifyEmails"
            hint={
              emailReady
                ? "One or more email addresses, separated by commas. Leave empty to switch email alerts off."
                : "Email sending is not connected yet, so nothing will be sent. Add SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and EMAIL_FROM to the site's environment variables, then alerts go to the addresses saved here."
            }
          >
            <Input id="notifyEmails" name="notifyEmails" defaultValue={s.notifyEmails ?? ""} maxLength={400} placeholder="you@example.com, manager@example.com" inputMode="email" />
          </Field>
        </Panel>

        <Panel title="Social media" description="A username or a full link both work.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Instagram" htmlFor="instagram"><Input id="instagram" name="instagram" defaultValue={s.instagram ?? ""} maxLength={200} placeholder="@yourhandle" /></Field>
            <Field label="Facebook" htmlFor="facebook"><Input id="facebook" name="facebook" defaultValue={s.facebook ?? ""} maxLength={200} /></Field>
            <Field label="TikTok" htmlFor="tiktok"><Input id="tiktok" name="tiktok" defaultValue={s.tiktok ?? ""} maxLength={200} placeholder="@yourhandle" /></Field>
            <Field label="X / Twitter" htmlFor="twitter"><Input id="twitter" name="twitter" defaultValue={s.twitter ?? ""} maxLength={200} /></Field>
          </div>
        </Panel>

        <Panel title="Currency & ordering">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Currency" htmlFor="currency" hint="Changes the symbol only — prices are not converted.">
              <Select id="currency" name="currency" defaultValue={s.currency}>
                {(Object.keys(CURRENCIES) as CurrencyCode[]).map((code) => (
                  <option key={code} value={code}>{CURRENCIES[code].label}</option>
                ))}
              </Select>
            </Field>
            <Field label="Pickup address" htmlFor="pickupAddress" hint="Shown to customers who choose pickup.">
              <Input id="pickupAddress" name="pickupAddress" defaultValue={s.pickupAddress ?? ""} maxLength={200} />
            </Field>
            <ToggleField name="deliveryEnabled" label="Offer delivery" defaultChecked={s.deliveryEnabled} />
            <ToggleField name="pickupEnabled" label="Offer pickup" defaultChecked={s.pickupEnabled} />
            <Field label="Notice on the menu page (optional)" htmlFor="orderNotice" className="sm:col-span-2" hint="e.g. “Orders close at 6pm. Party trays need 24 hours' notice.”">
              <Input id="orderNotice" name="orderNotice" defaultValue={s.orderNotice ?? ""} maxLength={240} />
            </Field>
          </div>
        </Panel>

        <Panel title="Payments" description="Switch each way of paying on or off.">
          <div className="grid gap-3">
            <ToggleField name="bankTransferEnabled" label="Bank transfer" hint="Customers see your account details after ordering and can send a receipt." defaultChecked={s.bankTransferEnabled} />
            <ToggleField name="payOnDeliveryEnabled" label="Pay on delivery / pickup" defaultChecked={s.payOnDeliveryEnabled} />
            <ToggleField
              name="onlinePaymentEnabled"
              label="Online card payment"
              hint={
                providerReady
                  ? "The selected provider's key is set up — customers can pay by card."
                  : "Not active yet: the selected provider's secret key has not been added to the site's environment variables. Customers won't see this option until it is."
              }
              defaultChecked={s.onlinePaymentEnabled}
            />
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Card payment provider" htmlFor="onlineProvider">
              <Select id="onlineProvider" name="onlineProvider" defaultValue={s.onlineProvider}>
                <option value="PAYSTACK">Paystack</option>
                <option value="FLUTTERWAVE">Flutterwave</option>
                <option value="STRIPE">Stripe</option>
              </Select>
            </Field>
            <span className="hidden sm:block" />
            <Field label="Bank name" htmlFor="bankName">
              <Input id="bankName" name="bankName" defaultValue={s.bankName ?? ""} maxLength={80} />
            </Field>
            <Field label="Account number" htmlFor="bankAccountNumber">
              <Input id="bankAccountNumber" name="bankAccountNumber" defaultValue={s.bankAccountNumber ?? ""} inputMode="numeric" maxLength={40} />
            </Field>
            <Field label="Account name" htmlFor="bankAccountName" className="sm:col-span-2">
              <Input id="bankAccountName" name="bankAccountName" defaultValue={s.bankAccountName ?? ""} maxLength={120} />
            </Field>
            <Field label="Booking deposit note" htmlFor="bookingDepositNote" className="sm:col-span-2" hint="Shown to customers after a training or catering request.">
              <Textarea id="bookingDepositNote" name="bookingDepositNote" defaultValue={s.bookingDepositNote ?? ""} maxLength={400} className="min-h-[72px]" />
            </Field>
          </div>
        </Panel>

        <div className="sticky bottom-[4.5rem] z-10 flex justify-end lg:bottom-4">
          <SubmitButton size="lg" variant="terracotta" className="shadow-lift">Save settings</SubmitButton>
        </div>
      </AdminForm>

      <Panel title="Delivery areas & fees" description="Customers pick their area at checkout. Enter a fixed fee and it is added to the total automatically. If the fee varies, fill in the text box instead (for example “₦1,500 – ₦3,000” or “Depends on destination”): the customer sees that text, nothing is added at checkout, and you enter the agreed fee on the order afterwards. With no areas, delivery is free." className="mt-6">
        <ul className="space-y-2.5">
          {zones.map((zone) => (
            <li key={zone.id} className="flex flex-wrap items-center gap-2">
              <AdminForm action={saveZone.bind(null, zone.id)} className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                <Input name="name" defaultValue={zone.name} required maxLength={80} aria-label="Area name" className="h-10 min-w-40 flex-1" />
                <div className="relative w-32">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">{symbol}</span>
                  <Input name="fee" defaultValue={toMajorInput(zone.fee)} inputMode="decimal" aria-label="Delivery fee" className="h-10 pl-7" />
                </div>
                <Input name="feeNote" defaultValue={zone.feeNote ?? ""} maxLength={60} placeholder="Or: fee shown as text" aria-label="Fee shown as text" className="h-10 w-52" />
                <input type="hidden" name="sortOrder" value={zone.sortOrder} />
                <label className="flex items-center gap-1.5 text-sm font-medium">
                  <input type="checkbox" name="active" defaultChecked={zone.active} className="h-4 w-4 accent-whatsapp" /> Active
                </label>
                <SubmitButton size="sm" variant="outline">Save</SubmitButton>
              </AdminForm>
              <DeleteButton iconOnly label={`Delete ${zone.name}`} confirm={`Delete the “${zone.name}” delivery area?`} action={deleteZone.bind(null, zone.id)} />
            </li>
          ))}
        </ul>
        <AdminForm action={saveZone.bind(null, null)} success="Area added" resetOnSuccess className="mt-4 flex flex-wrap items-center gap-2 border-t border-charcoal/10 pt-4">
          <Input name="name" required maxLength={80} placeholder="New area, e.g. Lekki Phase 1" aria-label="New area name" className="h-10 min-w-40 flex-1" />
          <div className="relative w-32">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">{symbol}</span>
            <Input name="fee" inputMode="decimal" placeholder="0" aria-label="Delivery fee" className="h-10 pl-7" />
          </div>
          <Input name="feeNote" maxLength={60} placeholder="Or: fee shown as text" aria-label="Fee shown as text" className="h-10 w-52" />
          <input type="hidden" name="sortOrder" value={zones.length + 1} />
          <SubmitButton size="sm"><Plus /> Add area</SubmitButton>
        </AdminForm>
      </Panel>
    </>
  );
}
