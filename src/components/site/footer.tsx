import Image from "next/image";
import Link from "next/link";
import type { SiteSettings } from "@prisma/client";
import { Clock, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { waLink } from "@/lib/whatsapp";

function socialUrl(value: string | null, base: string) {
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  return `${base}${value.replace(/^@/, "")}`;
}

export function Footer({ settings: s }: { settings: SiteSettings }) {
  const socials = [
    { label: "Instagram", href: socialUrl(s.instagram, "https://instagram.com/") },
    { label: "Facebook", href: socialUrl(s.facebook, "https://facebook.com/") },
    { label: "TikTok", href: socialUrl(s.tiktok, "https://tiktok.com/@") },
    { label: "X / Twitter", href: socialUrl(s.twitter, "https://x.com/") },
  ].filter((x): x is { label: string; href: string } => Boolean(x.href));

  return (
    <footer className="grain bg-charcoal text-cream">
      <div className="container grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <p className="flex items-center gap-3 font-serif text-3xl font-medium">
            <Image src="/brand/logo.png" alt="" width={48} height={48} className="h-12 w-12 rounded-full ring-1 ring-cream/20" />
            {s.brandName}
          </p>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-cream/70">{s.tagline}</p>
          <a
            href={waLink(s.whatsappNumber, `Hello ${s.brandName}, I have a question.`, s.countryCode)}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-whatsapp px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-whatsapp-deep"
          >
            <MessageCircle className="h-4 w-4" /> Chat on WhatsApp
          </a>
        </div>

        <div>
          <p className="text-[0.72rem] font-semibold uppercase tracking-[0.22em] text-saffron">Explore</p>
          <ul className="mt-4 space-y-2.5 text-sm text-cream/80">
            <li><Link href="/menu" className="hover:text-saffron">Order from the menu</Link></li>
            <li><Link href="/services#training" className="hover:text-saffron">Culinary training</Link></li>
            <li><Link href="/services#catering" className="hover:text-saffron">Catering & private chef</Link></li>
            <li><Link href="/#about" className="hover:text-saffron">Our story</Link></li>
            <li><Link href="/#gallery" className="hover:text-saffron">Gallery</Link></li>
          </ul>
        </div>

        <div>
          <p className="text-[0.72rem] font-semibold uppercase tracking-[0.22em] text-saffron">Visit & contact</p>
          <ul className="mt-4 space-y-3 text-sm text-cream/80">
            {s.address && (
              <li className="flex gap-2.5"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-saffron" /> {s.address}</li>
            )}
            {s.openingHours && (
              <li className="flex gap-2.5"><Clock className="mt-0.5 h-4 w-4 shrink-0 text-saffron" /> {s.openingHours}</li>
            )}
            {s.phone && (
              <li className="flex gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-saffron" />
                <a href={`tel:${s.phone.replace(/\s/g, "")}`} className="hover:text-saffron">{s.phone}</a>
              </li>
            )}
            {s.email && (
              <li className="flex gap-2.5">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-saffron" />
                <a href={`mailto:${s.email}`} className="hover:text-saffron">{s.email}</a>
              </li>
            )}
          </ul>
          {socials.length > 0 && (
            <ul className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-sm">
              {socials.map((x) => (
                <li key={x.label}>
                  <a href={x.href} target="_blank" rel="noopener noreferrer" className="underline decoration-saffron/50 underline-offset-4 hover:text-saffron">
                    {x.label}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <div className="border-t border-cream/10">
        <div className="container flex flex-col items-center justify-between gap-2 py-5 text-xs text-cream/50 sm:flex-row">
          <p>© {new Date().getFullYear()} {s.brandName}. All rights reserved.</p>
          <Link href="/admin" className="hover:text-cream">Vendor login</Link>
        </div>
      </div>
    </footer>
  );
}
