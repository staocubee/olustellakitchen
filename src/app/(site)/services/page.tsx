import type { Metadata } from "next";
import type { ServicePackage } from "@prisma/client";
import { ChefHat, GraduationCap } from "lucide-react";
import { prisma } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { CateringForm, CateringPackages, TrainingCourses, type PackageView } from "@/components/site/booking-forms";

export const metadata: Metadata = {
  title: "Training & Catering",
  description: "Hands-on culinary training and masterclasses, plus event catering, private chef hire and weekly meal prep.",
};

function toView(p: ServicePackage): PackageView {
  const startOfToday = new Date();
  startOfToday.setUTCHours(0, 0, 0, 0);
  return {
    id: p.id,
    title: p.title,
    summary: p.summary,
    description: p.description,
    image: p.image,
    price: p.price,
    priceNote: p.priceNote,
    duration: p.duration,
    skillLevel: p.skillLevel,
    format: p.format,
    items: p.items,
    cohortDates: p.cohortDates
      .filter((d) => d >= startOfToday)
      .sort((a, b) => a.getTime() - b.getTime())
      .map((d) => d.toISOString().slice(0, 10)),
  };
}

export default async function ServicesPage() {
  const packages = await prisma.servicePackage.findMany({
    where: { active: true },
    orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
  });
  const training = packages.filter((p) => p.type === "TRAINING").map(toView);
  const catering = packages.filter((p) => p.type === "CATERING").map(toView);

  return (
    <>
      <section className="container pb-12 pt-10 md:pt-14">
        <p className="eyebrow">Training & catering</p>
        <h1 className="mt-3 max-w-3xl text-4xl font-medium sm:text-5xl">Learn the craft, or leave the cooking to us.</h1>
        <p className="mt-4 max-w-2xl leading-relaxed text-muted-foreground">
          Two ways to work with us beyond the menu. Choose a track, send your request, and we&apos;ll finalise the details together on WhatsApp.
        </p>
        <div className="mt-7 flex flex-col gap-3 sm:flex-row">
          <Button asChild variant="default" size="lg">
            <a href="#training"><GraduationCap /> Culinary training</a>
          </Button>
          <Button asChild variant="outline" size="lg">
            <a href="#catering"><ChefHat /> Catering & private chef</a>
          </Button>
        </div>
      </section>

      {/* Track 1 — Training */}
      <section id="training" className="scroll-mt-16 border-t border-charcoal/10 bg-cream-deep/50 py-16 md:py-20">
        <div className="container">
          <p className="eyebrow">Track one</p>
          <h2 className="mt-3 text-3xl font-medium sm:text-4xl">Culinary training & masterclasses</h2>
          <p className="mt-3 max-w-2xl leading-relaxed text-muted-foreground">
            Structured, hands-on courses — from first-time cooks to people starting a food business.
          </p>
          <div className="mt-9">
            {training.length > 0 ? (
              <TrainingCourses courses={training} />
            ) : (
              <p className="rounded-2xl border border-dashed border-charcoal/20 py-14 text-center text-muted-foreground">
                New course dates are being planned. Message us on WhatsApp to join the waiting list.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Track 2 — Catering */}
      <section id="catering" className="grain scroll-mt-16 bg-charcoal py-16 text-cream md:py-20">
        <div className="container">
          <p className="text-[0.72rem] font-semibold uppercase tracking-[0.22em] text-saffron">Track two</p>
          <h2 className="mt-3 text-3xl font-medium sm:text-4xl">Cooking contracts & event catering</h2>
          <p className="mt-3 max-w-2xl leading-relaxed text-cream/70">
            Weddings, birthdays and corporate events, a private chef for the evening, or meals prepped for your whole week.
          </p>
          {catering.length > 0 && (
            <div className="mt-9">
              <CateringPackages packages={catering} />
            </div>
          )}
        </div>
      </section>

      <section className="container max-w-3xl py-16 md:py-20">
        <CateringForm packages={catering} />
      </section>
    </>
  );
}
