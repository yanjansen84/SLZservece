import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const ALLOWED_ORIGINS = new Set([
  "https://slzservece.vercel.app",
  "http://127.0.0.1:5173",
  "http://localhost:5173",
]);

function corsHeaders(req: Request) {
  const origin = req.headers.get("origin") ?? "";
  const allowOrigin = ALLOWED_ORIGINS.has(origin) ? origin : "https://slzservece.vercel.app";
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
}

function getAsaasBaseUrl(): string {
  const env = (Deno.env.get("ASAAS_ENV") ?? "production").toLowerCase();
  return env === "sandbox"
    ? "https://api-sandbox.asaas.com/v3"
    : "https://api.asaas.com/v3";
}

function onlyDigits(val?: string | null): string {
  return (val ?? "").replace(/\D/g, "");
}

function todayDateISO(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

Deno.serve(async (req: Request) => {
  const headers = { ...corsHeaders(req), "Content-Type": "application/json" };

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers });
  }

  try {
    const asaasKey = Deno.env.get("ASAAS_API_KEY");
    if (!asaasKey) {
      return new Response(
        JSON.stringify({ error: "Chave da API Asaas ainda não configurada no servidor." }),
        { status: 503, headers }
      );
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Não autenticado." }), { status: 401, headers });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData.user) {
      return new Response(JSON.stringify({ error: "Sessão inválida." }), { status: 401, headers });
    }

    const { negotiationId, cpfCnpjOverride } = await req.json();
    if (!negotiationId) {
      return new Response(JSON.stringify({ error: "Negociação inválida." }), { status: 400, headers });
    }

    const admin = createClient(supabaseUrl, supabaseServiceKey);

    const { data: neg, error: negErr } = await admin
      .from("negotiations")
      .select("id, os_code, contractor_id, executor_id, current_daily_rate, status, specialty")
      .eq("id", negotiationId)
      .single();

    if (negErr || !neg) {
      return new Response(JSON.stringify({ error: "Negociação não encontrada." }), {
        status: 404,
        headers,
      });
    }

    if (neg.contractor_id !== userData.user.id) {
      return new Response(
        JSON.stringify({ error: "Apenas o contratante pode gerar a cobrança Pix." }),
        { status: 403, headers }
      );
    }

    if (neg.status === "pago_em_custodia") {
      return new Response(
        JSON.stringify({ error: "Esta negociação já foi paga em custódia." }),
        { status: 409, headers }
      );
    }

    const dailyRate = Number(neg.current_daily_rate);
    const fee = Math.round(dailyRate * 0.05 * 100) / 100;
    const contractorTotal = Math.round((dailyRate + fee) * 100) / 100;

    // Reutilizar cobrança Pix pendente válida para evitar duplicação
    const { data: existingIntent } = await admin
      .from("asaas_payment_intents")
      .select("asaas_payment_id, amount, pix_payload, pix_qr_code_base64, expires_at")
      .eq("negotiation_id", neg.id)
      .eq("status", "PENDING")
      .eq("amount", contractorTotal)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (
      existingIntent &&
      existingIntent.pix_payload &&
      (!existingIntent.expires_at || new Date(existingIntent.expires_at).getTime() > Date.now() + 60_000)
    ) {
      return new Response(
        JSON.stringify({
          paymentId: existingIntent.asaas_payment_id,
          amount: Number(existingIntent.amount),
          pixCopyPaste: existingIntent.pix_payload,
          qrCodeImage: existingIntent.pix_qr_code_base64,
          expirationDate: existingIntent.expires_at,
        }),
        { status: 200, headers }
      );
    }

    const [{ data: profile }, { data: priv }] = await Promise.all([
      admin.from("profiles").select("name").eq("id", userData.user.id).single(),
      admin
        .from("profile_private_settings")
        .select("email, whatsapp, document_number, asaas_customer_id")
        .eq("profile_id", userData.user.id)
        .maybeSingle(),
    ]);

    const asaasBase = getAsaasBaseUrl();
    const asaasHeaders = {
      access_token: asaasKey,
      "Content-Type": "application/json",
      "User-Agent": "SLZService/1.0",
    };

    let customerId = priv?.asaas_customer_id as string | null;
    const cpfCnpj = onlyDigits(cpfCnpjOverride || priv?.document_number);

    if (!customerId) {
      if (cpfCnpj.length !== 11 && cpfCnpj.length !== 14) {
        return new Response(
          JSON.stringify({
            error: "Informe um CPF ou CNPJ válido para gerar o Pix no Asaas.",
            code: "CPF_CNPJ_REQUIRED",
          }),
          { status: 422, headers }
        );
      }

      const custRes = await fetch(`${asaasBase}/customers`, {
        method: "POST",
        headers: asaasHeaders,
        body: JSON.stringify({
          name: profile?.name ?? "Cliente SLZ Service",
          email: priv?.email ?? userData.user.email,
          cpfCnpj,
          mobilePhone: onlyDigits(priv?.whatsapp) || undefined,
          externalReference: userData.user.id,
          notificationDisabled: true,
        }),
      });

      const custJson = await custRes.json();
      if (!custRes.ok || !custJson.id) {
        const errMsg =
          custJson?.errors?.[0]?.description ?? "Não foi possível cadastrar pagador no Asaas.";
        return new Response(JSON.stringify({ error: errMsg }), { status: 400, headers });
      }

      customerId = custJson.id as string;
      await admin.from("profile_private_settings").upsert({
        profile_id: userData.user.id,
        document_number: cpfCnpj,
        asaas_customer_id: customerId,
        updated_at: new Date().toISOString(),
      });
    }

    // Criar cobrança Pix no Asaas
    const payRes = await fetch(`${asaasBase}/payments`, {
      method: "POST",
      headers: asaasHeaders,
      body: JSON.stringify({
        customer: customerId,
        billingType: "PIX",
        value: contractorTotal,
        dueDate: todayDateISO(),
        description: `SLZ Service ${neg.os_code} (${neg.specialty}) - Custodia protegida`,
        externalReference: neg.id,
      }),
    });

    const payJson = await payRes.json();
    if (!payRes.ok || !payJson.id) {
      const errMsg =
        payJson?.errors?.[0]?.description ?? "Não foi possível gerar a cobrança Pix no Asaas.";
      return new Response(JSON.stringify({ error: errMsg }), { status: 400, headers });
    }

    const paymentId = payJson.id as string;

    // Buscar QR Code e Pix Copia-e-Cola
    const qrRes = await fetch(`${asaasBase}/payments/${paymentId}/pixQrCode`, {
      method: "GET",
      headers: asaasHeaders,
    });
    const qrJson = await qrRes.json();
    if (!qrRes.ok || !qrJson.payload) {
      return new Response(
        JSON.stringify({ error: "Cobrança criada, mas não foi possível obter o QR Code Pix." }),
        { status: 502, headers }
      );
    }

    await admin.from("asaas_payment_intents").insert({
      negotiation_id: neg.id,
      contractor_id: userData.user.id,
      asaas_payment_id: paymentId,
      amount: contractorTotal,
      pix_payload: qrJson.payload,
      pix_qr_code_base64: qrJson.encodedImage ?? null,
      expires_at: qrJson.expirationDate ?? null,
      status: "PENDING",
    });

    return new Response(
      JSON.stringify({
        paymentId,
        amount: contractorTotal,
        pixCopyPaste: qrJson.payload,
        qrCodeImage: qrJson.encodedImage ?? null,
        expirationDate: qrJson.expirationDate ?? null,
      }),
      { status: 200, headers }
    );
  } catch (err) {
    console.error("asaas-create-pix error:", err);
    return new Response(
      JSON.stringify({ error: "Erro interno ao gerar cobrança Pix." }),
      { status: 500, headers }
    );
  }
});
