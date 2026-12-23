import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get("SUPABASE_URL");
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
const stripeSecretKey = Deno.env.get("STRIPE_SECRET_KEY");
const pricePlans: Record<string, string | undefined> = {
  [Deno.env.get("STRIPE_PRICE_STARTER") ?? "price_unconfigured_starter"]: "starter",
  [Deno.env.get("STRIPE_PRICE_PRO") ?? "price_unconfigured_pro"]: "pro",
  [Deno.env.get("STRIPE_PRICE_BUSINESS") ?? "price_unconfigured_business"]: "business",
};

async function signatureIsValid(payload: string, header: string, secret: string) {
  const parts = header.split(",").map((part) => part.split("=", 2));
  const timestamp = parts.find(([key]) => key === "t")?.[1];
  const signatures = parts.filter(([key]) => key === "v1").map(([, value]) => value);
  if (!timestamp || signatures.length === 0 || !/^\d+$/.test(timestamp)) return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signed = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${timestamp}.${payload}`));
  const expected = Array.from(new Uint8Array(signed), (byte) => byte.toString(16).padStart(2, "0")).join("");
  return signatures.some((signature) => {
    if (signature.length !== expected.length) return false;
    let difference = 0;
    for (let index = 0; index < expected.length; index += 1) difference |= signature.charCodeAt(index) ^ expected.charCodeAt(index);
    return difference === 0;
  });
}

function dbStatus(status: unknown) {
  if (status === "active" || status === "trialing" || status === "past_due" || status === "incomplete" || status === "canceled") return status;
  if (status === "unpaid" || status === "paused") return "past_due";
  return "canceled";
}

Deno.serve(async (request: Request) => {
  if (request.method !== "POST") return new Response("Method not allowed.", { status: 405 });
  if (!supabaseUrl || !serviceRoleKey || !webhookSecret || !stripeSecretKey) {
    console.error("Stripe webhook server configuration is incomplete.");
    return new Response("Webhook is not configured.", { status: 503 });
  }
  const signature = request.headers.get("stripe-signature");
  const rawBody = await request.text();
  if (!signature || !(await signatureIsValid(rawBody, signature, webhookSecret))) {
    return new Response("Invalid Stripe signature.", { status: 400 });
  }

  let event: { id?: string; type?: string; created?: number; data?: { object?: Record<string, unknown> } };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return new Response("Invalid event body.", { status: 400 });
  }
  if (!event.id || !event.type || typeof event.created !== "number" || !event.data?.object) return new Response("Invalid Stripe event.", { status: 400 });
  const supabase = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const object = event.data.object;

  if (event.type.startsWith("customer.subscription.")) {
    const subscriptionId = typeof object.id === "string" ? object.id : null;
    const customerId = typeof object.customer === "string" ? object.customer : (object.customer as { id?: string } | null)?.id;
    const metadata = object.metadata as Record<string, string> | undefined;
    const priceId = (((object.items as { data?: Array<{ price?: { id?: string } }> } | undefined)?.data?.[0]?.price?.id) ?? "");
    let businessId = metadata?.business_id;
    if (!businessId && customerId) {
      const { data: existing } = await supabase.from("subscriptions").select("business_id").eq("stripe_customer_id", customerId).maybeSingle();
      businessId = existing?.business_id;
    }
    if (!subscriptionId || !businessId) {
      console.error("Subscription event is missing its workspace metadata.", event.id);
      return new Response("Subscription workspace is missing.", { status: 400 });
    }
    const plan = pricePlans[priceId] ?? metadata?.plan;
    if (!plan || !["starter", "pro", "business"].includes(plan)) {
      console.error("Subscription event has an unknown plan.", event.id);
      return new Response("Subscription plan is not recognized.", { status: 400 });
    }
    const periodStart = typeof object.current_period_start === "number" ? new Date(object.current_period_start * 1000).toISOString() : null;
    const periodEnd = typeof object.current_period_end === "number" ? new Date(object.current_period_end * 1000).toISOString() : null;
    const { error } = await supabase.rpc("sync_stripe_subscription", {
      p_business_id: businessId,
      p_customer_id: customerId,
      p_subscription_id: subscriptionId,
      p_plan: plan,
      p_status: event.type === "customer.subscription.deleted" ? "canceled" : dbStatus(object.status),
      p_period_start: periodStart,
      p_period_end: periodEnd,
      p_event_created: event.created,
    });
    if (error) {
      console.error("Subscription sync failed.", event.id, error.message);
      return new Response("Could not update subscription.", { status: 500 });
    }
  } else if (event.type === "checkout.session.completed") {
    const metadata = object.metadata as Record<string, string> | undefined;
    const businessId = metadata?.business_id;
    const customerId = typeof object.customer === "string" ? object.customer : (object.customer as { id?: string } | null)?.id;
    const subscriptionId = typeof object.subscription === "string" ? object.subscription : (object.subscription as { id?: string } | null)?.id;
    const plan = metadata?.plan;
    if (businessId && customerId && subscriptionId && plan && ["starter", "pro", "business"].includes(plan)) {
      const { error } = await supabase.rpc("sync_stripe_subscription", {
        p_business_id: businessId,
        p_customer_id: customerId,
        p_subscription_id: subscriptionId,
        p_plan: plan,
        p_status: "incomplete",
        p_period_start: null,
        p_period_end: null,
        p_event_created: event.created,
      });
      if (error) {
        console.error("Checkout sync failed.", event.id, error.message);
        return new Response("Could not update checkout.", { status: 500 });
      }
    }
  } else if (event.type === "invoice.payment_failed") {
    const subscriptionId = typeof object.subscription === "string" ? object.subscription : (object.subscription as { id?: string } | null)?.id;
    if (subscriptionId) {
      let stripeSubscriptionResponse: Response;
      try {
        stripeSubscriptionResponse = await fetch(`https://api.stripe.com/v1/subscriptions/${encodeURIComponent(subscriptionId)}`, {
          headers: { authorization: `Bearer ${stripeSecretKey}` },
          signal: AbortSignal.timeout(10000),
        });
      } catch (error) {
        console.error("Could not retrieve subscription after failed invoice.", event.id, error instanceof Error ? error.message : "unknown error");
        return new Response("Could not retrieve subscription.", { status: 502 });
      }
      if (!stripeSubscriptionResponse.ok) {
        console.error("Stripe subscription lookup failed.", event.id, stripeSubscriptionResponse.status);
        return new Response("Could not retrieve subscription.", { status: 502 });
      }
      const current = await stripeSubscriptionResponse.json();
      const metadata = current.metadata as Record<string, string> | undefined;
      const currentPriceId = (((current.items as { data?: Array<{ price?: { id?: string } }> } | undefined)?.data?.[0]?.price?.id) ?? "");
      const plan = pricePlans[currentPriceId] ?? metadata?.plan;
      const businessId = metadata?.business_id;
      const customerId = typeof current.customer === "string" ? current.customer : (current.customer as { id?: string } | null)?.id;
      const periodStart = typeof current.current_period_start === "number" ? new Date(current.current_period_start * 1000).toISOString() : null;
      const periodEnd = typeof current.current_period_end === "number" ? new Date(current.current_period_end * 1000).toISOString() : null;
      if (!businessId || !plan || !customerId) return new Response("Subscription metadata is missing.", { status: 400 });
      const { error } = await supabase.rpc("sync_stripe_subscription", {
        p_business_id: businessId,
        p_customer_id: customerId,
        p_subscription_id: subscriptionId,
        p_plan: plan,
        p_status: dbStatus(current.status),
        p_period_start: periodStart,
        p_period_end: periodEnd,
        p_event_created: event.created,
      });
      if (error) {
        console.error("Invoice sync failed.", event.id, error.message);
        return new Response("Could not update invoice status.", { status: 500 });
      }
    }
  }

  return Response.json({ received: true });
});
