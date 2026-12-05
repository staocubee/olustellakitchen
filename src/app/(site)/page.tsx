import Link from "next/link";
import { ArrowRight, ChefHat, GraduationCap, MessageCircle, Quote, ShieldCheck, Star } from "lucide-react";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { dishInclude, getHighlights, toMenuDish } from "@/lib/queries";
import { formatMoney } from "@/lib/money";
import { waLink } from "@/lib/whatsapp";
import { Button } from "@/components/ui/button";
import { SmartImage } from "@/components/smart-image";
import { DishCard } from "@/components/site/dish-card";

export default async function HomePage() {
  const settings = await getSettings();
  const [{ specials, featured }, testimonials, gallery, heroDishRaw] = await Promise.all([
    getHighlights(),
    prisma.testimonial.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }], take: 6 }),
    prisma.galleryImage.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }], take: 12 }),
    settings.heroDishId
      ? prisma.dish.findFirst({ where: { id: settings.heroDishId, active: true }, include: dishInclude })
      : null,
  ]);

  const signature = heroDishRaw ? toMenuDish(heroDishRaw) : (featured[0] ?? specials[0] ?? null);
  const signaturePrice = signature?.variants.length ? Math.min(...signature.variants.map((v) => v.price)) : null;
  const heroImage = settings.heroImage || signature?.image || null;
  const paragraphs = (text: string) => text.split(/\n{2,}|\r?\n/).filter((p) => p.trim());

  return (
    <>
      {/* ───────────── Hero ───────────── */}
      <section className="grain relative overflow-hidden bg-charcoal text-cream">
        <div className="container grid items-center gap-10 py-14 md:py-20 lg:grid-cols-[1.05fr_1fr] lg:gap-16 lg:py-28">
          <div className="animate-fade-up">
            <p className="text-[0.72rem] font-semibold uppercase tracking-[0.24em] text-saffron">{settings.heroEyebrow}</p>
            <h1 className="display mt-5">{settings.heroHeadline}</h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-cream/75 sm:text-lg">{settings.heroSubheadline}</p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Button asChild variant="saffron" size="lg">
                <Link href="/menu">
                  Order Fresh Meals <ArrowRight />
                </Link>
              </Button>
              <Button asChild variant="outline-light" size="lg">
                <Link href="/services">Book Catering / Training</Link>
              </Button>
            </div>
            <p className="mt-6 flex items-center gap-2 text-sm text-cream/60">
              <MessageCircle className="h-4 w-4 text-whatsapp" /> Order online, confirm in seconds on WhatsApp.
            </p>
          </div>

          <div className="relative animate-fade-up [animation-delay:120ms]">
            <div className="relative aspect-[4/5] overflow-hidden rounded-[2rem] bg-charcoal-soft shadow-lift sm:aspect-[5/4] lg:aspect-[4/5]">
              <SmartImage src={heroImage} alt={signature?.name ?? settings.brandName} priority sizes="(max-width: 1024px) 100vw, 50vw" className="object-top" />
              <div className="absolute inset-0 bg-gradient-to-t from-charcoal/70 via-transparent to-transparent" />
            </div>
            {signature && (
              <Link
                href="/menu"
                className="absolute inset-x-4 bottom-4 flex items-center justify-between gap-4 rounded-2xl bg-cream/95 p-4 text-charcoal shadow-lift backdrop-blur transition hover:bg-cream sm:inset-x-auto sm:-left-6 sm:bottom-8 sm:w-80"
              >
                <div className="min-w-0">
                  <p className="eyebrow">Signature dish</p>
                  <p className="mt-1 truncate font-serif text-xl font-medium">{signature.name}</p>
                  {signaturePrice !== null && (
                    <p className="text-sm text-muted-foreground">from {formatMoney(signaturePrice, settings.currency)}</p>
                  )}
                </div>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-terracotta text-white">
                  <ArrowRight className="h-4 w-4" />
                </span>
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* ───────────── Trust strip ───────────── */}
      {settings.badges.length > 0 && (
        <section className="border-b border-charcoal/10 bg-cream-deep/60">
          <ul className="container flex flex-wrap items-center justify-center gap-x-8 gap-y-3 py-5 text-sm font-medium text-charcoal/80">
            {settings.badges.map((badge) => (
              <li key={badge} className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-terracotta" /> {badge}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ───────────── Specials & featured ───────────── */}
      {specials.length > 0 && (
        <section className="section pb-0 md:pb-0">
          <div className="container">
            <SectionHeading eyebrow="Fresh today" title="Today's specials" href="/menu" cta="See the full menu" />
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {specials.slice(0, 3).map((dish) => (
                <DishCard key={dish.id} dish={dish} />
              ))}
            </div>
          </div>
        </section>
      )}

      {featured.length > 0 && (
        <section className="section">
          <div className="container">
            <SectionHeading eyebrow="Customer favourites" title="The dishes people come back for" href="/menu" cta="See the full menu" />
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {featured.slice(0, 6).map((dish) => (
                <DishCard key={dish.id} dish={dish} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ───────────── Services ───────────── */}
      <section className="section bg-cream-deep/60">
        <div className="container">
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow">Beyond the menu</p>
            <h2 className="mt-3 text-3xl font-medium sm:text-4xl">Learn to cook it. Or let us cook for your people.</h2>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-2">
            <ServiceTeaser
              href="/services#training"
              icon={<GraduationCap className="h-5 w-5" />}
              title="Culinary training & masterclasses"
              text="One-on-one intensives, weekend group classes and online masterclasses — real recipes, real technique, at your pace."
              cta="View courses"
            />
            <ServiceTeaser
              href="/services#catering"
              icon={<ChefHat className="h-5 w-5" />}
              title="Event catering & private chef"
              text="Weddings, birthdays, corporate lunches, weekly meal prep. Tell us the date and guest count and we'll plan the rest."
              cta="Request a quote"
              dark
            />
          </div>
        </div>
      </section>

      {/* ───────────── About ───────────── */}
      <section id="about" className="section scroll-mt-16">
        <div className="container grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <div className="relative">
            <div className="relative aspect-[4/5] overflow-hidden rounded-[2rem] bg-cream-deep shadow-lift">
              <SmartImage src={settings.chefImage} alt={settings.chefName} sizes="(max-width: 1024px) 100vw, 50vw" className="object-top" />
            </div>
            <div className="absolute -bottom-5 right-4 rounded-2xl bg-charcoal px-5 py-4 text-cream shadow-lift sm:right-8">
              <p className="font-serif text-xl">{settings.chefName}</p>
              <p className="text-xs uppercase tracking-[0.18em] text-saffron">{settings.chefTitle}</p>
            </div>
          </div>
          <div>
            <p className="eyebrow">Our story</p>
            <h2 className="mt-3 text-3xl font-medium sm:text-4xl">{settings.aboutTitle}</h2>
            <div className="mt-5 space-y-4 text-base leading-relaxed text-charcoal/80">
              {paragraphs(settings.aboutBody).map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
            {settings.philosophy && (
              <blockquote className="mt-7 border-l-2 border-saffron pl-5 font-serif text-xl italic leading-snug text-charcoal">
                “{settings.philosophy}”
              </blockquote>
            )}
            {settings.badges.length > 0 && (
              <ul className="mt-7 grid gap-2.5 sm:grid-cols-2">
                {settings.badges.map((badge) => (
                  <li key={badge} className="flex items-center gap-2.5 rounded-lg border border-charcoal/10 bg-card px-3.5 py-2.5 text-sm font-medium">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-terracotta" /> {badge}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* ───────────── Testimonials ───────────── */}
      {testimonials.length > 0 && (
        <section className="section grain bg-charcoal text-cream">
          <div className="container">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-[0.72rem] font-semibold uppercase tracking-[0.24em] text-saffron">Kind words</p>
              <h2 className="mt-3 text-3xl font-medium sm:text-4xl">What our customers say</h2>
            </div>
            <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {testimonials.map((t) => (
                <figure key={t.id} className="flex flex-col rounded-2xl border border-cream/10 bg-charcoal-soft p-6">
                  <Quote className="h-6 w-6 text-saffron" />
                  <blockquote className="mt-4 flex-1 font-serif text-lg leading-relaxed text-cream/90">{t.quote}</blockquote>
                  <figcaption className="mt-6 flex items-center justify-between gap-3 border-t border-cream/10 pt-4">
                    <div>
                      <p className="text-sm font-semibold">{t.name}</p>
                      {t.role && <p className="text-xs text-cream/60">{t.role}</p>}
                    </div>
                    <div className="flex gap-0.5" aria-label={`${t.rating} out of 5 stars`}>
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star key={i} className={i < t.rating ? "h-3.5 w-3.5 fill-saffron text-saffron" : "h-3.5 w-3.5 text-cream/20"} />
                      ))}
                    </div>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ───────────── Gallery ───────────── */}
      {gallery.length > 0 && (
        <section id="gallery" className="section scroll-mt-16">
          <div className="container">
            <div className="mx-auto max-w-2xl text-center">
              <p className="eyebrow">Gallery</p>
              <h2 className="mt-3 text-3xl font-medium sm:text-4xl">From our kitchen, events and classes</h2>
            </div>
            <div className="mt-10 columns-2 gap-3 sm:gap-4 lg:columns-3">
              {gallery.map((img, i) => (
                <figure
                  key={img.id}
                  className="group relative mb-3 break-inside-avoid overflow-hidden rounded-xl bg-cream-deep sm:mb-4"
                  style={{ aspectRatio: ["4/5", "1/1", "4/3", "3/4"][i % 4] }}
                >
                  <SmartImage src={img.url} alt={img.caption ?? "Gallery photo"} sizes="(max-width: 1024px) 50vw, 33vw" className="transition-transform duration-500 group-hover:scale-105" />
                  {(img.caption || img.tag) && (
                    <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-charcoal/80 to-transparent p-3 pt-8 text-xs text-cream">
                      {img.tag && <span className="mr-1.5 font-semibold uppercase tracking-wider text-saffron">{img.tag}</span>}
                      {img.caption}
                    </figcaption>
                  )}
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ───────────── Closing CTA ───────────── */}
      <section className="bg-terracotta text-white">
        <div className="container flex flex-col items-start justify-between gap-6 py-12 md:flex-row md:items-center">
          <div>
            <h2 className="text-3xl font-medium sm:text-4xl">Hungry? Let&apos;s get cooking.</h2>
            <p className="mt-2 text-white/80">Order now, or message us with any question.</p>
          </div>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Button asChild size="lg" variant="default">
              <Link href="/menu">Order from the menu</Link>
            </Button>
            <Button asChild size="lg" variant="outline-light">
              <a href={waLink(settings.whatsappNumber, `Hello ${settings.brandName}!`, settings.countryCode)} target="_blank" rel="noopener noreferrer">
                <MessageCircle /> WhatsApp us
              </a>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}

function SectionHeading({ eyebrow, title, href, cta }: { eyebrow: string; title: string; href: string; cta: string }) {
  return (
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="mt-3 text-3xl font-medium sm:text-4xl">{title}</h2>
      </div>
      <Link href={href} className="inline-flex items-center gap-1.5 text-sm font-semibold text-terracotta underline-offset-4 hover:underline">
        {cta} <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}

function ServiceTeaser({
  href,
  icon,
  title,
  text,
  cta,
  dark,
}: {
  href: string;
  icon: React.ReactNode;
  title: string;
  text: string;
  cta: string;
  dark?: boolean;
}) {
  return (
    <Link
      href={href}
      className={
        dark
          ? "group flex flex-col rounded-2xl bg-charcoal p-7 text-cream shadow-soft transition hover:shadow-lift sm:p-9"
          : "group flex flex-col rounded-2xl border border-charcoal/10 bg-card p-7 shadow-soft transition hover:shadow-lift sm:p-9"
      }
    >
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-saffron text-charcoal">{icon}</span>
      <h3 className="mt-5 text-2xl font-medium">{title}</h3>
      <p className={dark ? "mt-3 flex-1 leading-relaxed text-cream/70" : "mt-3 flex-1 leading-relaxed text-muted-foreground"}>{text}</p>
      <span className={dark ? "mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-saffron" : "mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-terracotta"}>
        {cta} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
      </span>
    </Link>
  );
}
