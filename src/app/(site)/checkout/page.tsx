import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { CheckoutForm } from "@/components/site/checkout-form";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default async function CheckoutPage() {
  const zones = await prisma.deliveryZone.findMany({
    where: { active: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { id: true, name: true, fee: true, feeNote: true },
  });

  return (
    <div className="container pb-24 pt-10 md:pt-14">
      <p className="eyebrow">Checkout</p>
      <h1 className="mt-3 text-4xl font-medium sm:text-5xl">Almost there.</h1>
      <CheckoutForm zones={zones} />
    </div>
  );
}
