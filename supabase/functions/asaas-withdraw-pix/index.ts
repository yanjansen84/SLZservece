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

function detectPixKeyType(key: string): "CPF" | "CNPJ" | "EMAIL" | "PHONE" | "EVP" {
  const trimmed = key.trim();
  if (trimmed.includes("@")) return "EMAIL";
  const digits = trimmed.replace(/\D/g, "");
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed)) {
    return "EVP";
  }
  if (digits.length === 14) return "CNPJ";
  if (digits.length === 11 && !trimmed.startsWith("+") && !trimmed.startsWith("(")) return "CPF";
  if (digits.length >= 10 && digits.length <= 13) return "PHONE";
  return "EVP";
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

    const { amount, pixKey } = await req.json();
    const numericAmount = Math.round(Number(amount) * 100) / 100;
    const cleanKey = String(pixKey ?? "").trim();

    if (!numericAmount || numericAmount < 10) {
      return new Response(
        JSON.stringify({ error: "Valor mínimo para saque Pix é de R$ 10,00." }),
        { status: 400, headers }
      );
    }
    if (!cleanKey) {
      return new Response(JSON.stringify({ error: "Informe uma chave Pix válida." }), {
        status: 400,
        headers,
      });
    }

    const admin = createClient(supabaseUrl, supabaseServiceKey);

    const { data: txs } = await admin
      .from("wallet_transactions")
      .select("net_amount")
      .eq("profile_id", userData.user.id)
      .in("kind", ["entrada", "saida", "saque"]);

    const available = (txs ?? []).reduce((acc, row) => acc + Number(row.net_amount), 0);
    if (available < numericAmount) {
      return new Response(
        JSON.stringify({ error: "Saldo disponível insuficiente para este saque." }),
        { status: 422, headers }
      );
    }

    await admin.from("profile_private_settings").upsert({
      profile_id: userData.user.id,
      pix_key: cleanKey,
      updated_at: new Date().toISOString(),
    });

    const asaasBase = getAsaasBaseUrl();
    const pixAddressKeyType = detectPixKeyType(cleanKey);

    const transferRes = await fetch(`${asaasBase}/transfers`, {
      method: "POST",
      headers: {
        access_token: asaasKey,
        "Content-Type": "application/json",
        "User-Agent": "SLZService/1.0",
      },
      body: JSON.stringify({
        value: numericAmount,
        operationType: "PIX",
        pixAddressKey: cleanKey,
        pixAddressKeyType,
        description: "Saque carteira SLZ Service",
      }),
    });

    const transferJson = await transferRes.json();
    if (!transferRes.ok || !transferJson.id) {
      const errMsg =
        transferJson?.errors?.[0]?.description ??
        "O Asaas não conseguiu processar esta transferência Pix.";
      return new Response(JSON.stringify({ error: errMsg }), { status: 400, headers });
    }

    await admin.from("wallet_transactions").insert({
      profile_id: userData.user.id,
      title: `Saque via Pix — ${cleanKey}`,
      subtitle: "Transferência enviada via Asaas",
      kind: "saque",
      gross_amount: numericAmount,
      fee_amount: 0,
      net_amount: -numericAmount,
      asaas_transfer_id: String(transferJson.id),
    });

    return new Response(
      JSON.stringify({
        transferId: transferJson.id,
        status: transferJson.status ?? "PENDING",
      }),
      { status: 200, headers }
    );
  } catch (err) {
    console.error("asaas-withdraw-pix error:", err);
    return new Response(
      JSON.stringify({ error: "Erro interno ao processar saque Pix." }),
      { status: 500, headers }
    );
  }
});
