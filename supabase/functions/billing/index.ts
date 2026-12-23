import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get("SUPABASE_URL");
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const stripeSecretKey = Deno.env.get("STRIPE_SECRET_KEY");
const appUrl = Deno.env.get("APP_URL");
const prices: Record<string, string | undefined> = {
  starter: Deno.env.get("STRIPE_PRICE_STARTER"),
  pro: Deno.env.get("STRIPE_PRICE_PRO"),
  business: Deno.env.get("STRIPE_PRICE_BUSINESS"),
};
const originHeaders = {
  "access-control-allow-headers": "authorization, apikey, content-type, x-client-info",
  "access-control-allow-methods": "POST, OPTIONS",
};

function json(body: Record<string, unknown>, status: number, origin: string | null) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json",
      "cache-control": "no-store",
      ...(origin ? { ...originHeaders, "access-control-allow-origin": origin, vary: "Origin" } : {}),
    },
  });
}

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("origin");
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: { ...originHeaders, "access-control-allow-origin": origin ?? "*" } });
  }
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405, origin);
  if (!supabaseUrl || !serviceRoleKey || !stripeSecretKey || !appUrl) {
    console.error("Billing function server configuration is incomplete.");
    return json({ error: "Billing is not configured yet." }, 503, origin);
  }

  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) return json({ error: "Sign in to manage billing." }, 401, origin);
  const token = authorization.slice(7);
  const supabase = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: userData, error: userError } = await supabase.auth.getUser(token);
  if (userError || !userData.user) return json({ error: "Your session has expired. Sign in again." }, 401, origin);
  const { data: profile } = await supabase.from("profiles").select("suspended_at").eq("id", userData.user.id).maybeSingle();
  if (profile?.suspended_at) return json({ error: "This account cannot manage billing." }, 403, origin);

  let payload: { action?: unknown; plan?: unknown; businessId?: unknown };
  try {
    const body = await request.text();
    if (body.length > 2000) return json({ error: "Request is too large." }, 413, origin);
    const parsed: unknown = JSON.parse(body);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return json({ error: "Invalid request." }, 400, origin);
    payload = parsed as { action?: unknown; plan?: unknown; businessId?: unknown };
  } catch {
    return json({ error: "Invalid request." }, 400, origin);
  }
  if (payload.action !== "checkout" && payload.action !== "portal") return json({ error: "Choose a valid billing action." }, 400, origin);
  if (typeof payload.businessId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(payload.businessId)) {
    return json({ error: "A valid business workspace is required." }, 400, origin);
  }

  const { data: membership, error: membershipError } = await supabase
    .from("business_members")
    .select("role")
    .eq("business_id", payload.businessId)
    .eq("user_id", userData.user.id)
    .maybeSingle();
  if (membershipError || !membership || !["owner", "admin"].includes(membership.role)) {
    return json({ error: "You don't have permission to manage this workspace's billing." }, 403, origin);
  }
  const { data: subscription, error: subscriptionError } = await supabase
    .from("subscriptions")
    .select("stripe_customer_id,stripe_subscription_id,status")
    .eq("business_id", payload.businessId)
    .maybeSingle();
  if (subscriptionError) {
    console.error("Unable to load subscription.", subscriptionError.message);
    return json({ error: "Unable to load subscription details." }, 500, origin);
  }

  const endpoint = payload.action === "portal"
    ? "https://api.stripe.com/v1/billing_portal/sessions"
    : "https://api.stripe.com/v1/checkout/sessions";
  if (payload.action === "portal" && !subscription?.stripe_customer_id) {
    return json({ error: "No Stripe customer is associated with this workspace yet." }, 400, origin);
  }
  if (payload.action === "checkout" && subscription?.status && ["active", "trialing", "past_due"].includes(subscription.status)) {
    return json({ error: "This workspace already has a subscription. Use the billing portal to change or cancel it." }, 409, origin);
  }

  const redirectBase = new URL(appUrl);
  if (!["https:", "http:"].includes(redirectBase.protocol) || redirectBase.username || redirectBase.password) {
    console.error("APP_URL is not a valid application URL.");
    return json({ error: "Billing redirect is not configured correctly." }, 503, origin);
  }
  const form = new URLSearchParams();
  if (payload.action === "portal") {
    form.set("customer", subscription!.stripe_customer_id!);
    form.set("return_url", new URL("/?billing=return", redirectBase).toString());
  } else {
    if (typeof payload.plan !== "string" || !Object.hasOwn(prices, payload.plan) || !prices[payload.plan]) {
      return json({ error: "The selected plan has no configured Stripe price." }, 503, origin);
    }
    form.set("mode", "subscription");
    form.set("line_items[0][price]", prices[payload.plan]!);
    form.set("line_items[0][quantity]", "1");
    form.set("client_reference_id", payload.businessId);
    form.set("metadata[business_id]", payload.businessId);
    form.set("metadata[plan]", payload.plan);
    form.set("subscription_data[metadata][business_id]", payload.businessId);
    form.set("subscription_data[metadata][plan]", payload.plan);
    form.set("success_url", new URL("/?checkout=success", redirectBase).toString());
    form.set("cancel_url", new URL("/?checkout=cancelled", redirectBase).toString());
    form.set("allow_promotion_codes", "true");
    form.set("billing_address_collection", "required");
    if (subscription?.stripe_customer_id) form.set("customer", subscription.stripe_customer_id);
    else if (userData.user.email) form.set("customer_email", userData.user.email);
  }

  let stripeResponse: Response;
  try {
    stripeResponse = await fetch(endpoint, {
      method: "POST",
      headers: { authorization: `Bearer ${stripeSecretKey}`, "content-type": "application/x-www-form-urlencoded" },
      body: form.toString(),
      signal: AbortSignal.timeout(15000),
    });
  } catch (error) {
    console.error("Stripe request failed.", error instanceof Error ? error.message : "unknown error");
    return json({ error: "The payment provider is temporarily unavailable." }, 502, origin);
  }
  const stripeData = await stripeResponse.json();
  if (!stripeResponse.ok) {
    console.error("Stripe rejected a billing request.", stripeResponse.status, stripeData?.error?.type);
    return json({ error: "The payment provider could not start this billing session." }, 502, origin);
  }
  if (typeof stripeData.url !== "string") return json({ error: "The payment provider returned an invalid session." }, 502, origin);
  return json({ url: stripeData.url }, 200, origin);
});
