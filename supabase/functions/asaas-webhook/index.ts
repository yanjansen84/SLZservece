import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    const expectedToken = Deno.env.get("ASAAS_WEBHOOK_TOKEN");
    const providedToken = req.headers.get("asaas-access-token") ?? "";

    if (!expectedToken || !providedToken || !timingSafeEqual(expectedToken, providedToken)) {
      return new Response(JSON.stringify({ error: "Unauthorized webhook token" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    const event = String(body?.event ?? "");
    const payment = body?.payment;

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const admin = createClient(supabaseUrl, supabaseServiceKey);

    if (
      (event === "PAYMENT_RECEIVED" || event === "PAYMENT_CONFIRMED") &&
      payment?.id
    ) {
      const asaasPaymentId = String(payment.id);
      let negotiationId = payment.externalReference ? String(payment.externalReference) : null;

      if (!negotiationId) {
        const { data: intent } = await admin
          .from("asaas_payment_intents")
          .select("negotiation_id")
          .eq("asaas_payment_id", asaasPaymentId)
          .maybeSingle();
        negotiationId = intent?.negotiation_id ?? null;
      }

      if (negotiationId) {
        const { error: rpcErr } = await admin.rpc("confirm_escrow_from_webhook", {
          p_negotiation_id: negotiationId,
          p_asaas_payment_id: asaasPaymentId,
        });
        if (rpcErr) {
          console.error("confirm_escrow_from_webhook error:", rpcErr);
          return new Response(JSON.stringify({ error: "Escrow confirmation failed" }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }
      }
    } else if (
      (event === "PAYMENT_OVERDUE" || event === "PAYMENT_REFUNDED") &&
      payment?.id
    ) {
      const mapped = event === "PAYMENT_REFUNDED" ? "REFUNDED" : "OVERDUE";
      await admin
        .from("asaas_payment_intents")
        .update({ status: mapped, updated_at: new Date().toISOString() })
        .eq("asaas_payment_id", String(payment.id));
    }

    return new Response(JSON.stringify({ received: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("asaas-webhook error:", err);
    return new Response(JSON.stringify({ error: "Invalid payload" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }
});
