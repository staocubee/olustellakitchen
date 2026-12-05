import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Online payment gateways. Each provider needs only its secret key in the
 * environment; pick the active one in Admin → Settings.
 *
 *   initializePayment()  → returns the hosted checkout URL to send the customer to
 *   verifyWebhook()      → authenticates a webhook and extracts the paid order reference
 *
 * Webhook URLs to register with the gateway:
 *   https://YOUR-DOMAIN/api/webhooks/paystack
 *   https://YOUR-DOMAIN/api/webhooks/flutterwave
 *   https://YOUR-DOMAIN/api/webhooks/stripe
 */

export type Provider = "PAYSTACK" | "FLUTTERWAVE" | "STRIPE";

export type InitInput = {
  orderReference: string; // ORD-2026-8492
  amountMinor: number;
  currency: string;
  email: string;
  name: string;
  phone: string;
  description: string;
  returnUrl: string;
};

export type WebhookResult =
  | { ok: false; status: number; reason: string }
  | { ok: true; paid: null } // authentic, but not a "payment succeeded" event
  | { ok: true; paid: { orderReference: string; amountMinor: number; gatewayRef: string } };

export function providerConfigured(provider: Provider) {
  switch (provider) {
    case "PAYSTACK":
      return Boolean(process.env.PAYSTACK_SECRET_KEY);
    case "FLUTTERWAVE":
      return Boolean(process.env.FLUTTERWAVE_SECRET_KEY);
    case "STRIPE":
      return Boolean(process.env.STRIPE_SECRET_KEY);
  }
}

/** Gateways reject a reused transaction reference, so each attempt gets a suffix. */
function attemptReference(orderReference: string) {
  return `${orderReference}-${Date.now().toString(36)}`;
}

/** "ORD-2026-8492-mb1x2k" → "ORD-2026-8492" */
function orderReferenceFrom(value: unknown): string | null {
  const match = /^(ORD-\d{4}-\d{4,6})/.exec(String(value ?? ""));
  return match ? match[1] : null;
}

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export async function initializePayment(provider: Provider, input: InitInput): Promise<string> {
  const txRef = attemptReference(input.orderReference);

  if (provider === "PAYSTACK") {
    const res = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: input.email,
        amount: input.amountMinor, // Paystack expects kobo
        currency: input.currency,
        reference: txRef,
        callback_url: input.returnUrl,
        metadata: { order_reference: input.orderReference, customer_name: input.name, phone: input.phone },
      }),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.status || !json?.data?.authorization_url) {
      throw new Error(json?.message ?? "Paystack could not start the payment.");
    }
    return json.data.authorization_url as string;
  }

  if (provider === "FLUTTERWAVE") {
    const res = await fetch("https://api.flutterwave.com/v3/payments", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.FLUTTERWAVE_SECRET_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        tx_ref: txRef,
        amount: input.amountMinor / 100, // Flutterwave expects major units
        currency: input.currency,
        redirect_url: input.returnUrl,
        customer: { email: input.email, name: input.name, phonenumber: input.phone },
        customizations: { title: input.description },
        meta: { order_reference: input.orderReference },
      }),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || json?.status !== "success" || !json?.data?.link) {
      throw new Error(json?.message ?? "Flutterwave could not start the payment.");
    }
    return json.data.link as string;
  }

  // STRIPE — Checkout Session via the REST API (no SDK needed)
  const body = new URLSearchParams({
    mode: "payment",
    success_url: input.returnUrl,
    cancel_url: input.returnUrl,
    client_reference_id: input.orderReference,
    customer_email: input.email,
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": input.currency.toLowerCase(),
    "line_items[0][price_data][unit_amount]": String(input.amountMinor),
    "line_items[0][price_data][product_data][name]": input.description,
    "metadata[order_reference]": input.orderReference,
  });
  const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.url) {
    throw new Error(json?.error?.message ?? "Stripe could not start the payment.");
  }
  return json.url as string;
}

export function verifyWebhook(provider: Provider, rawBody: string, headers: Headers): WebhookResult {
  let event: any;
  const parse = () => {
    try {
      event = JSON.parse(rawBody);
      return true;
    } catch {
      return false;
    }
  };

  if (provider === "PAYSTACK") {
    const secret = process.env.PAYSTACK_SECRET_KEY;
    if (!secret) return { ok: false, status: 503, reason: "Paystack is not configured" };
    const expected = createHmac("sha512", secret).update(rawBody).digest("hex");
    if (!safeEqual(expected, headers.get("x-paystack-signature") ?? "")) {
      return { ok: false, status: 401, reason: "Bad signature" };
    }
    if (!parse()) return { ok: false, status: 400, reason: "Bad JSON" };
    if (event?.event !== "charge.success" || event?.data?.status !== "success") return { ok: true, paid: null };
    const orderReference =
      orderReferenceFrom(event.data?.metadata?.order_reference) ?? orderReferenceFrom(event.data?.reference);
    if (!orderReference) return { ok: true, paid: null };
    return {
      ok: true,
      paid: { orderReference, amountMinor: Number(event.data.amount), gatewayRef: String(event.data.reference) },
    };
  }

  if (provider === "FLUTTERWAVE") {
    const hash = process.env.FLUTTERWAVE_WEBHOOK_HASH;
    if (!hash) return { ok: false, status: 503, reason: "Flutterwave is not configured" };
    if (!safeEqual(hash, headers.get("verif-hash") ?? "")) {
      return { ok: false, status: 401, reason: "Bad signature" };
    }
    if (!parse()) return { ok: false, status: 400, reason: "Bad JSON" };
    if (event?.event !== "charge.completed" || event?.data?.status !== "successful") return { ok: true, paid: null };
    const orderReference = orderReferenceFrom(event.data?.tx_ref);
    if (!orderReference) return { ok: true, paid: null };
    return {
      ok: true,
      paid: {
        orderReference,
        amountMinor: Math.round(Number(event.data.amount) * 100),
        gatewayRef: String(event.data.id ?? event.data.tx_ref),
      },
    };
  }

  // STRIPE
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return { ok: false, status: 503, reason: "Stripe is not configured" };
  const header = headers.get("stripe-signature") ?? "";
  const parts = Object.fromEntries(
    header.split(",").map((p) => {
      const i = p.indexOf("=");
      return [p.slice(0, i), p.slice(i + 1)];
    }),
  ) as Record<string, string>;
  const timestamp = Number(parts.t);
  if (!timestamp || !parts.v1) return { ok: false, status: 401, reason: "Bad signature" };
  if (Math.abs(Date.now() / 1000 - timestamp) > 300) return { ok: false, status: 401, reason: "Stale signature" };
  const expected = createHmac("sha256", secret).update(`${parts.t}.${rawBody}`).digest("hex");
  if (!safeEqual(expected, parts.v1)) return { ok: false, status: 401, reason: "Bad signature" };
  if (!parse()) return { ok: false, status: 400, reason: "Bad JSON" };
  const session = event?.data?.object;
  if (event?.type !== "checkout.session.completed" || session?.payment_status !== "paid") {
    return { ok: true, paid: null };
  }
  const orderReference =
    orderReferenceFrom(session.client_reference_id) ?? orderReferenceFrom(session.metadata?.order_reference);
  if (!orderReference) return { ok: true, paid: null };
  return {
    ok: true,
    paid: {
      orderReference,
      amountMinor: Number(session.amount_total),
      gatewayRef: String(session.payment_intent ?? session.id),
    },
  };
}
