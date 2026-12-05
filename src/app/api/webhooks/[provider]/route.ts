import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { verifyWebhook, type Provider } from "@/lib/payments";

const PROVIDERS: Record<string, Provider> = {
  paystack: "PAYSTACK",
  flutterwave: "FLUTTERWAVE",
  stripe: "STRIPE",
};

/**
 * Payment gateway webhooks: /api/webhooks/paystack | flutterwave | stripe
 * Verifies the signature, then marks the matching order as paid + confirmed.
 */
export async function POST(request: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider: slug } = await params;
  const provider = PROVIDERS[slug.toLowerCase()];
  if (!provider) return NextResponse.json({ error: "Unknown provider" }, { status: 404 });

  // The raw body is needed byte-for-byte for signature verification.
  const rawBody = await request.text();
  const result = verifyWebhook(provider, rawBody, request.headers);
  if (!result.ok) return NextResponse.json({ error: result.reason }, { status: result.status });
  if (!result.paid) return NextResponse.json({ received: true });

  const order = await prisma.order.findUnique({ where: { reference: result.paid.orderReference } });
  if (!order) return NextResponse.json({ received: true, note: "order not found" });

  // Never accept an underpayment as full payment.
  if (result.paid.amountMinor < order.total) {
    console.warn(`Underpayment on ${order.reference}: got ${result.paid.amountMinor}, expected ${order.total}`);
    return NextResponse.json({ received: true, note: "amount mismatch" });
  }

  if (order.paymentStatus !== "PAID") {
    await prisma.order.update({
      where: { id: order.id },
      data: {
        paymentStatus: "PAID",
        paymentRef: result.paid.gatewayRef,
        status: order.status === "PENDING" ? "CONFIRMED" : order.status,
      },
    });
    revalidatePath("/admin", "layout");
  }

  return NextResponse.json({ received: true });
}
