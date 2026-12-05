import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSettings, toPublicSettings } from "@/lib/settings";
import { initializePayment } from "@/lib/payments";

/** Starts a hosted checkout for an order and returns the gateway URL. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { orderId?: string } | null;
  if (!body?.orderId || typeof body.orderId !== "string") {
    return NextResponse.json({ error: "Missing order." }, { status: 400 });
  }

  const [order, settings] = await Promise.all([
    prisma.order.findUnique({ where: { id: body.orderId } }),
    getSettings(),
  ]);
  if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
  if (order.paymentStatus === "PAID") {
    return NextResponse.json({ error: "This order is already paid." }, { status: 409 });
  }
  if (order.status === "CANCELLED") {
    return NextResponse.json({ error: "This order was cancelled." }, { status: 409 });
  }
  if (!toPublicSettings(settings).onlinePaymentEnabled) {
    return NextResponse.json({ error: "Online payment is not available right now." }, { status: 503 });
  }
  if (!order.email) {
    return NextResponse.json({ error: "An email address is needed to pay online." }, { status: 400 });
  }

  const origin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || new URL(request.url).origin;

  try {
    const url = await initializePayment(settings.onlineProvider, {
      orderReference: order.reference,
      amountMinor: order.total,
      currency: order.currency,
      email: order.email,
      name: order.customerName,
      phone: order.phone,
      description: `${settings.brandName} order ${order.reference}`,
      returnUrl: `${origin}/order/${order.id}?paid=1`,
    });
    return NextResponse.json({ url });
  } catch (error) {
    console.error("Payment initialise failed", error);
    const message = error instanceof Error ? error.message : "Could not start the payment.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
