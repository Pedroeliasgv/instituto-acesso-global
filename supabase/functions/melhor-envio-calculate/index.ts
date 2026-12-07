
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const ORIGIN_CEP = "06414025";
const QUOTE_VALIDITY_MINUTES = 15;

const BOOK = {
  id: "intimus",
  width: 16,
  height: 23,
  length: 3,
  weight: 0.4,
  insurance_value: 69.90,
};

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function createResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

function getShippingLabel(
  company: string,
  service: string,
): string | null {
  const normalizedCompany = company.toLowerCase();
  const normalizedService = service.toLowerCase();

  if (normalizedCompany.includes("correios")) {
    if (normalizedService.includes("sedex")) {
      return "Correios SEDEX";
    }

    if (normalizedService.includes("pac")) {
      return "Correios PAC";
    }

    return null;
  }

  if (normalizedCompany.includes("jadlog")) {
    if (
      normalizedService.includes("package") ||
      normalizedService.includes("econômico") ||
      normalizedService.includes("economico")
    ) {
      return "Jadlog Econômico";
    }

    if (
      normalizedService.includes("com") ||
      normalizedService.includes("expresso")
    ) {
      return "Jadlog Expresso";
    }
  }

  return null;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return createResponse({ error: "Método não permitido." }, 405);
  }

  try {
    const environment =
      Deno.env.get("MELHOR_ENVIO_ACTIVE_ENVIRONMENT") ?? "sandbox";

    if (!["sandbox", "production"].includes(environment)) {
      throw new Error("Ambiente do Melhor Envio inválido.");
    }

    const isProduction = environment === "production";

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    const email = Deno.env.get(
      isProduction
        ? "MELHOR_ENVIO_PROD_CONTACT_EMAIL"
        : "MELHOR_ENVIO_CONTACT_EMAIL",
    );

    if (!supabaseUrl || !serviceRoleKey || !email) {
      throw new Error("Configuração incompleta no servidor.");
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const body = await req.json();

    const destinationCep = String(body.cep || "").replace(/\D/g, "");
    const quantity = Number(body.quantity ?? 1);

    if (!/^\d{8}$/.test(destinationCep)) {
      return createResponse({ error: "Informe um CEP válido." }, 400);
    }

    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
      return createResponse({ error: "Quantidade inválida." }, 400);
    }

    const { data: tokenData, error: tokenError } = await supabase
      .from("melhor_envio_tokens")
      .select("access_token, expires_at")
      .eq("id", isProduction ? 2 : 1)
      .maybeSingle();

    if (tokenError || !tokenData) {
      throw new Error("Autorização do Melhor Envio não encontrada.");
    }

    if (
      !tokenData.expires_at ||
      new Date(tokenData.expires_at).getTime() <= Date.now()
    ) {
      throw new Error("A autorização do Melhor Envio expirou.");
    }

    const payload = {
      from: { postal_code: ORIGIN_CEP },
      to: { postal_code: destinationCep },
      products: [{ ...BOOK, quantity }],
      options: {
        receipt: false,
        own_hand: false,
      },
    };

    const apiUrl = isProduction
      ? "https://melhorenvio.com.br/api/v2/me/shipment/calculate"
      : "https://sandbox.melhorenvio.com.br/api/v2/me/shipment/calculate";

    const response = await fetch(apiUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
        "User-Agent": `Intimus Checkout (${email})`,
      },
      body: JSON.stringify(payload),
    });

    const result = await response.json().catch(() => null);

    if (!response.ok) {
      console.error("Erro na API Melhor Envio:", response.status);
      return createResponse(
        { error: "Não foi possível calcular o frete." },
        502,
      );
    }

    if (!Array.isArray(result)) {
      return createResponse(
        { error: "Resposta inválida do serviço de frete." },
        502,
      );
    }

    const validQuotes = result
      .filter((item) => {
        const price = Number(item.custom_price ?? item.price);
        const serviceId = String(item.id ?? "").trim();

        return (
          !item.error &&
          serviceId.length > 0 &&
          Number.isFinite(price) &&
          price >= 0
        );
      })
      .map((item) => {
        const company = String(item.company?.name ?? "Transportadora");
        const service = String(item.name ?? "")
          .replace(/^\./, "")
          .trim();

        const label = getShippingLabel(company, service);

        if (!label) return null;

        const price = Number(item.custom_price ?? item.price);
        const deliveryTime = Number(
          item.custom_delivery_time ?? item.delivery_time,
        );

        return {
          quote_token: crypto.randomUUID(),
          destination_cep: destinationCep,
          quantity,
          service_id: String(item.id),
          service_name: service,
          price_cents: Math.round(price * 100),
          delivery_time:
            Number.isFinite(deliveryTime) && deliveryTime >= 0
              ? Math.round(deliveryTime)
              : null,
          expires_at: new Date(
            Date.now() + QUOTE_VALIDITY_MINUTES * 60 * 1000,
          ).toISOString(),
          label,
          company,
          price,
        };
      })
      .filter((quote) => quote !== null);

    // Evita opções duplicadas da mesma modalidade.
    const uniqueQuotes = validQuotes.filter(
      (quote, index, array) =>
        array.findIndex((item) => item.label === quote.label) === index,
    );

    if (uniqueQuotes.length === 0) {
      return createResponse(
        { error: "Nenhuma opção de entrega disponível para esse CEP." },
        404,
      );
    }

    const records = uniqueQuotes.map((quote) => ({
      quote_token: quote.quote_token,
      destination_cep: quote.destination_cep,
      quantity: quote.quantity,
      service_id: quote.service_id,
      service_name: quote.service_name,
      price_cents: quote.price_cents,
      delivery_time: quote.delivery_time,
      expires_at: quote.expires_at,
    }));

    const { error: insertError } = await supabase
      .from("shipping_quotes")
      .insert(records);

    if (insertError) {
      console.error("Erro ao registrar cotações:", insertError);
      return createResponse(
        { error: "Não foi possível registrar as opções de entrega." },
        500,
      );
    }

    const quotes = uniqueQuotes.map((quote) => ({
      quote_token: quote.quote_token,
      id: quote.service_id,
      name: quote.service_name,
      company: quote.company,
      label: quote.label,
      price: quote.price,
      delivery_time: quote.delivery_time,
      expires_in_minutes: QUOTE_VALIDITY_MINUTES,
    }));

    return createResponse({ quotes });
  } catch (error) {
    console.error("Erro na cotação:", error);
    return createResponse(
      { error: "Erro interno ao calcular o frete." },
      500,
    );
  }
});
