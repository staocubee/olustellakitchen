"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { BarChart3, CalendarDays, Check, Clock, Loader2, MapPin, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { createBooking, type CreateBookingInput } from "@/actions/bookings";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Slider } from "@/components/ui/slider";
import { SmartImage } from "@/components/smart-image";
import { useMoney } from "@/components/site/site-provider";
import { CUISINES, EVENT_TYPES, SERVICE_KINDS } from "@/lib/constants";
import { cn, formatDateString } from "@/lib/utils";

export type PackageView = {
  id: string;
  title: string;
  summary: string;
  description: string;
  image: string | null;
  price: number | null;
  priceNote: string | null;
  duration: string | null;
  skillLevel: string | null;
  format: string | null;
  items: string[];
  cohortDates: string[]; // YYYY-MM-DD, upcoming only
};

function useSubmitBooking() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const submit = (input: CreateBookingInput) =>
    startTransition(async () => {
      const result = await createBooking(input);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      router.push(`/booking/${result.data.bookingId}?wa=1`);
    });
  return { pending, submit };
}

function PriceTag({ pkg }: { pkg: PackageView }) {
  const money = useMoney();
  if (pkg.price === null) return <span className="font-serif text-xl font-medium">Price on request</span>;
  return (
    <span>
      <span className="font-serif text-2xl font-medium tabular-nums">{money(pkg.price)}</span>
      {pkg.priceNote && <span className="ml-1.5 text-xs text-muted-foreground">{pkg.priceNote}</span>}
    </span>
  );
}

function SubmitOnWhatsApp({ pending, label }: { pending: boolean; label: string }) {
  return (
    <Button type="submit" variant="whatsapp" size="lg" className="w-full" disabled={pending}>
      {pending ? <Loader2 className="animate-spin" /> : <MessageCircle />}
      {pending ? "Saving your request…" : label}
    </Button>
  );
}

/* ───────────────────────── Training ───────────────────────── */

export function TrainingCourses({ courses }: { courses: PackageView[] }) {
  const [selected, setSelected] = useState<PackageView | null>(null);

  return (
    <>
      <div className="grid gap-6 lg:grid-cols-3">
        {courses.map((course) => (
          <article key={course.id} className="flex flex-col overflow-hidden rounded-2xl border border-charcoal/10 bg-card shadow-soft">
            <div className="relative aspect-[16/10] bg-cream-deep">
              <SmartImage src={course.image} alt={course.title} sizes="(max-width: 1024px) 100vw, 33vw" />
            </div>
            <div className="flex flex-1 flex-col p-5">
              <div className="flex flex-wrap gap-1.5">
                {course.format && <Badge variant="default"><MapPin /> {course.format}</Badge>}
                {course.duration && <Badge variant="outline"><Clock /> {course.duration}</Badge>}
                {course.skillLevel && <Badge variant="outline"><BarChart3 /> {course.skillLevel}</Badge>}
              </div>
              <h3 className="mt-4 text-2xl font-medium leading-snug">{course.title}</h3>
              {course.summary && <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{course.summary}</p>}

              {course.items.length > 0 && (
                <details className="group mt-4 rounded-lg border border-charcoal/10 bg-white/50 open:bg-white/80">
                  <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                    Curriculum · {course.items.length} modules
                    <span className="text-terracotta transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <ol className="space-y-2 px-4 pb-4 text-sm">
                    {course.items.map((item, i) => (
                      <li key={i} className="flex gap-3">
                        <span className="font-serif text-terracotta">{String(i + 1).padStart(2, "0")}</span>
                        <span className="leading-relaxed text-charcoal/80">{item}</span>
                      </li>
                    ))}
                  </ol>
                </details>
              )}

              <div className="mt-4 flex items-start gap-2 text-sm">
                <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-terracotta" />
                <span className="text-charcoal/80">
                  {course.cohortDates.length > 0
                    ? `Next: ${course.cohortDates.slice(0, 3).map(formatDateString).join(" · ")}`
                    : "Dates arranged to suit you"}
                </span>
              </div>

              <div className="mt-auto flex items-end justify-between gap-3 pt-6">
                <PriceTag pkg={course} />
                <Button variant="terracotta" size="sm" onClick={() => setSelected(course)}>
                  Book this course
                </Button>
              </div>
            </div>
          </article>
        ))}
      </div>

      <Sheet open={selected !== null} onOpenChange={(open) => !open && setSelected(null)}>
        <SheetContent side="right" className="overflow-y-auto p-6">
          {selected && <TrainingForm course={selected} />}
        </SheetContent>
      </Sheet>
    </>
  );
}

function TrainingForm({ course }: { course: PackageView }) {
  const { pending, submit } = useSubmitBooking();
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [eventDate, setEventDate] = useState(course.cohortDates[0] ?? "");
  const [participants, setParticipants] = useState(1);
  const [message, setMessage] = useState("");

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        submit({ type: "TRAINING", packageId: course.id, customerName, phone, email, eventDate, guestCount: participants, message });
      }}
    >
      <div>
        <p className="eyebrow">Book a course</p>
        <SheetTitle className="mt-2">{course.title}</SheetTitle>
        <SheetDescription className="mt-1.5">
          Reserve your place — we&apos;ll confirm dates and payment with you on WhatsApp.
        </SheetDescription>
      </div>

      <Field label="Full name" htmlFor="t-name">
        <Input id="t-name" value={customerName} onChange={(e) => setCustomerName(e.target.value)} autoComplete="name" required minLength={2} maxLength={80} />
      </Field>
      <Field label="Phone / WhatsApp number" htmlFor="t-phone">
        <Input id="t-phone" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" required />
      </Field>
      <Field label="Email (optional)" htmlFor="t-email">
        <Input id="t-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
      </Field>

      {course.cohortDates.length > 0 ? (
        <Field label="Preferred start date" htmlFor="t-date">
          <Select id="t-date" value={eventDate} onChange={(e) => setEventDate(e.target.value)}>
            {course.cohortDates.map((d) => (
              <option key={d} value={d}>{formatDateString(d)}</option>
            ))}
            <option value="">Another date — let&apos;s discuss</option>
          </Select>
        </Field>
      ) : (
        <Field label="Preferred start date (optional)" htmlFor="t-date">
          <Input id="t-date" type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} />
        </Field>
      )}

      <Field label="Number of participants" htmlFor="t-count">
        <Input id="t-count" type="number" inputMode="numeric" min={1} max={50} value={participants} onChange={(e) => setParticipants(Math.max(1, Math.min(50, Number(e.target.value) || 1)))} />
      </Field>
      <Field label="Anything we should know? (optional)" htmlFor="t-msg">
        <Textarea id="t-msg" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={1000} placeholder="Your cooking experience, what you'd love to learn…" />
      </Field>

      <SubmitOnWhatsApp pending={pending} label="Request booking on WhatsApp" />
    </form>
  );
}

/* ───────────────────────── Catering ───────────────────────── */

export function CateringPackages({ packages }: { packages: PackageView[] }) {
  return (
    <div className="grid gap-5 md:grid-cols-3">
      {packages.map((pkg) => (
        <article key={pkg.id} className="flex flex-col rounded-2xl border border-cream/10 bg-charcoal-soft p-6">
          <h3 className="text-2xl font-medium text-cream">{pkg.title}</h3>
          {pkg.summary && <p className="mt-2 text-sm leading-relaxed text-cream/65">{pkg.summary}</p>}
          <ul className="mt-5 flex-1 space-y-2.5 text-sm text-cream/85">
            {pkg.items.map((item, i) => (
              <li key={i} className="flex gap-2.5">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-saffron" /> {item}
              </li>
            ))}
          </ul>
          <div className="mt-6 border-t border-cream/10 pt-4 text-cream [&_.text-muted-foreground]:text-cream/60">
            <PriceTag pkg={pkg} />
          </div>
        </article>
      ))}
    </div>
  );
}

export function CateringForm({ packages }: { packages: PackageView[] }) {
  const { pending, submit } = useSubmitBooking();
  const [serviceKind, setServiceKind] = useState<string>(SERVICE_KINDS[0]);
  const [eventType, setEventType] = useState<string>(EVENT_TYPES[0]);
  const [packageId, setPackageId] = useState("");
  const [guestCount, setGuestCount] = useState(50);
  const [eventDate, setEventDate] = useState("");
  const [location, setLocation] = useState("");
  const [cuisines, setCuisines] = useState<string[]>([]);
  const [budget, setBudget] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");

  const isEvent = serviceKind === "Event Catering";
  const sliderMax = isEvent ? 1000 : 60;
  const guests = Math.min(guestCount, sliderMax);

  return (
    <form
      className="space-y-7 rounded-2xl border border-charcoal/10 bg-card p-5 shadow-soft sm:p-8"
      onSubmit={(e) => {
        e.preventDefault();
        if (!eventDate) return void toast.error("Choose the date you need us.");
        submit({
          type: "CATERING",
          packageId: packageId || undefined,
          serviceKind,
          eventType: isEvent ? eventType : undefined,
          guestCount: guests,
          eventDate,
          location,
          cuisine: cuisines.join(", "),
          budget,
          customerName,
          phone,
          email,
          message,
        });
      }}
    >
      <div>
        <p className="eyebrow">Request a quote</p>
        <h3 className="mt-2 text-2xl font-medium sm:text-3xl">Tell us about your event</h3>
      </div>

      <div>
        <p className="mb-2 text-[0.8rem] font-semibold text-charcoal/80">What do you need?</p>
        <div role="radiogroup" aria-label="Service" className="grid gap-2 sm:grid-cols-3">
          {SERVICE_KINDS.map((kind) => (
            <button
              key={kind}
              type="button"
              role="radio"
              aria-checked={serviceKind === kind}
              onClick={() => {
                setServiceKind(kind);
                if (kind !== "Event Catering") setGuestCount((g) => Math.min(g, 60));
              }}
              className={cn(
                "rounded-lg border px-4 py-3 text-sm font-semibold transition-colors",
                serviceKind === kind ? "border-terracotta bg-terracotta text-white" : "border-charcoal/15 bg-white/60 hover:border-charcoal/40",
              )}
            >
              {kind}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {isEvent && (
          <Field label="Occasion" htmlFor="c-type">
            <Select id="c-type" value={eventType} onChange={(e) => setEventType(e.target.value)}>
              {EVENT_TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Select>
          </Field>
        )}
        <Field label={isEvent ? "Event date" : "Start date"} htmlFor="c-date">
          <Input id="c-date" type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} required />
        </Field>
        <Field label="Location / venue" htmlFor="c-loc" className={isEvent ? "sm:col-span-2" : undefined}>
          <Input id="c-loc" value={location} onChange={(e) => setLocation(e.target.value)} maxLength={200} placeholder="Area or venue name" />
        </Field>
      </div>

      <div>
        <div className="flex items-baseline justify-between">
          <label id="c-guests-label" className="text-[0.8rem] font-semibold text-charcoal/80">
            {isEvent ? "Number of guests" : "Number of people"}
          </label>
          <span className="font-serif text-3xl font-medium tabular-nums text-terracotta">
            {guests}
            {guests >= sliderMax ? "+" : ""}
          </span>
        </div>
        <Slider
          aria-labelledby="c-guests-label"
          className="mt-2"
          min={isEvent ? 10 : 1}
          max={sliderMax}
          step={isEvent ? 10 : 1}
          value={[guests]}
          onValueChange={([v]) => setGuestCount(v)}
        />
        <div className="mt-1 flex justify-between text-xs text-muted-foreground">
          <span>{isEvent ? 10 : 1}</span>
          <span>{sliderMax}+</span>
        </div>
      </div>

      <div>
        <p className="mb-2 text-[0.8rem] font-semibold text-charcoal/80">Cuisine preferences</p>
        <div className="flex flex-wrap gap-2">
          {CUISINES.map((c) => {
            const active = cuisines.includes(c);
            return (
              <button
                key={c}
                type="button"
                aria-pressed={active}
                onClick={() => setCuisines((cur) => (active ? cur.filter((x) => x !== c) : [...cur, c]))}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
                  active ? "border-charcoal bg-charcoal text-cream" : "border-charcoal/15 bg-white/60 hover:border-charcoal/40",
                )}
              >
                {c}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Estimated budget (optional)" htmlFor="c-budget" hint="A rough figure helps us suggest the right menu.">
          <Input id="c-budget" inputMode="decimal" value={budget} onChange={(e) => setBudget(e.target.value.replace(/[^\d.,]/g, ""))} placeholder="e.g. 500,000" />
        </Field>
        {packages.length > 0 && (
          <Field label="Package (optional)" htmlFor="c-pkg">
            <Select id="c-pkg" value={packageId} onChange={(e) => setPackageId(e.target.value)}>
              <option value="">Not sure yet — advise me</option>
              {packages.map((p) => (
                <option key={p.id} value={p.id}>{p.title}</option>
              ))}
            </Select>
          </Field>
        )}
      </div>

      <div className="grid gap-4 border-t border-charcoal/10 pt-6 sm:grid-cols-2">
        <Field label="Full name" htmlFor="c-name">
          <Input id="c-name" value={customerName} onChange={(e) => setCustomerName(e.target.value)} autoComplete="name" required minLength={2} maxLength={80} />
        </Field>
        <Field label="Phone / WhatsApp number" htmlFor="c-phone">
          <Input id="c-phone" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" required />
        </Field>
        <Field label="Email (optional)" htmlFor="c-email" className="sm:col-span-2">
          <Input id="c-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </Field>
        <Field label="Tell us more (optional)" htmlFor="c-msg" className="sm:col-span-2">
          <Textarea id="c-msg" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={1000} placeholder="Dishes you have in mind, dietary needs, service style…" />
        </Field>
      </div>

      <div>
        <SubmitOnWhatsApp pending={pending} label="Send request on WhatsApp" />
        <p className="mt-3 text-center text-xs text-muted-foreground">
          Your request is saved, then WhatsApp opens with the details filled in so we can agree a quote quickly.
        </p>
      </div>
    </form>
  );
}
