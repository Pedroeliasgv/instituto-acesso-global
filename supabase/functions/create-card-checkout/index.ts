
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SITE_URL = "https://institutoacessoglobal.com.br";

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

function buildCheckoutUrl(id: string) {
  const baseUrl = Deno.env.get("ASAAS_API_URL") || "";

  const checkoutDomain = baseUrl.includes("sandbox")
    ? "https://sandbox.asaas.com"
    : "https://www.asaas.com";

  return `${checkoutDomain}/checkoutSession/show?id=${encodeURIComponent(id)}`;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Método não permitido." }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const asaasApiKey = Deno.env.get("ASAAS_API_KEY");

    const asaasApiUrl =
      Deno.env.get("ASAAS_API_URL") ||
      "https://api-sandbox.asaas.com/v3";

    if (!supabaseUrl || !serviceRoleKey || !asaasApiKey) {
      throw new Error("Configurações obrigatórias não encontradas.");
    }

    const supabase = createClient(
      supabaseUrl,
      serviceRoleKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      },
    );

    const body = await req.json();

    const orderId = body?.order_id;
    const publicToken = body?.public_token;

    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    if (
      typeof orderId !== "string" ||
      !uuidRegex.test(orderId)
    ) {
      return jsonResponse({ error: "Pedido inválido." }, 400);
    }

    if (
      typeof publicToken !== "string" ||
      !uuidRegex.test(publicToken)
    ) {
      return jsonResponse(
        { error: "Autorização do pedido inválida." },
        400,
      );
    }

    // O pedido só é localizado quando ID e token correspondem.
    const { data: order, error: orderError } = await supabase
      .from("orders")
      .select(`
        id,
        total,
        payment_status,
        payment_method,
        asaas_payment_id,
        asaas_checkout_id,
        customer_name,
        customer_email,
        customer_phone,
        customer_cpf,
        zip_code,
        street,
        number,
        complement,
        neighborhood,
        city,
        state
      `)
      .eq("id", orderId)
      .eq("public_token", publicToken)
      .maybeSingle();

    if (orderError || !order) {
      if (orderError) {
        console.error(
          "Erro ao consultar pedido:",
          orderError.code,
        );
      }

      return jsonResponse(
        { error: "Pedido não encontrado ou autorização inválida." },
        404,
      );
    }

    if (order.payment_status !== "pending") {
      return jsonResponse(
        { error: "Este pedido não está disponível para pagamento." },
        409,
      );
    }

    if (order.asaas_payment_id) {
      return jsonResponse(
        { error: "Este pedido já possui uma cobrança PIX." },
        409,
      );
    }

    if (
      !Number.isSafeInteger(Number(order.total)) ||
      Number(order.total) <= 0
    ) {
      return jsonResponse(
        { error: "Valor do pedido inválido." },
        400,
      );
    }

    // Reutiliza o checkout caso o cliente tente novamente.
    if (order.asaas_checkout_id) {
      return jsonResponse({
        success: true,
        checkout_id: order.asaas_checkout_id,
        checkout_url: buildCheckoutUrl(order.asaas_checkout_id),
      });
    }

    const total = Number(
      (Number(order.total) / 100).toFixed(2),
    );

    const customerName = String(
      order.customer_name ?? "",
    )
      .trim()
      .slice(0, 30);

    const address = String(order.street ?? "").trim();
    const addressNumber = String(order.number ?? "").trim();
    const postalCode = String(order.zip_code ?? "").replace(/\D/g, "");
    const province = String(order.neighborhood ?? "").trim();
    const complement = String(order.complement ?? "").trim();

    if (!customerName) {
      return jsonResponse(
        { error: "O nome do cliente não foi informado." },
        400,
      );
    }

    if (
      !address ||
      !addressNumber ||
      postalCode.length !== 8 ||
      !province
    ) {
      console.error("Endereço incompleto no pedido:", {
        order_id: order.id,
        has_address: Boolean(address),
        has_number: Boolean(addressNumber),
        postal_code_length: postalCode.length,
        has_province: Boolean(province),
      });

      return jsonResponse(
        {
          error: "O endereço do pedido está incompleto. Confira rua, número, CEP e bairro.",
        },
        400,
      );
    }

    const checkoutPayload = {
      billingTypes: ["CREDIT_CARD"],
      chargeTypes: ["DETACHED", "INSTALLMENT"],
      minutesToExpire: 60,
      externalReference: order.id,

      callback: {
        successUrl: `${SITE_URL}/checkout?payment=success&order=${encodeURIComponent(order.id)}`,
        cancelUrl: `${SITE_URL}/checkout?payment=cancelled&order=${encodeURIComponent(order.id)}`,
        expiredUrl: `${SITE_URL}/checkout?payment=expired&order=${encodeURIComponent(order.id)}`,
      },

      customerData: {
        name: customerName,
        cpfCnpj: String(order.customer_cpf ?? "").replace(/\D/g, ""),
        email: order.customer_email,
        phone: String(order.customer_phone ?? "").replace(/\D/g, ""),
        address,
        addressNumber,
        complement,
        postalCode,
        province,
      },

      items: [
        {
          name: "Livro Intimus",
          description: "Livro físico e frete",
          quantity: 1,
          value: total,
        },
      ],

      installment: {
        maxInstallmentCount: 6,
      },
    };

    const asaasResponse = await fetch(
      `${asaasApiUrl.replace(/\/+$/, "")}/checkouts`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          access_token: asaasApiKey,
        },
        body: JSON.stringify(checkoutPayload),
      },
    );

    let checkoutData: any = null;

    try {
      checkoutData = await asaasResponse.json();
    } catch {
      checkoutData = null;
    }

    if (!asaasResponse.ok || !checkoutData?.id) {
      console.error("Erro ao criar checkout Asaas:", {
        status: asaasResponse.status,
      });

      return jsonResponse(
        {
          error: "Não foi possível iniciar o pagamento com cartão.",
        },
        502,
      );
    }

    // Atualização condicional: impede vincular um segundo checkout
    // se o pedido já tiver sido alterado por outra requisição.
    const { data: updatedOrder, error: updateError } =
      await supabase
        .from("orders")
        .update({
          asaas_checkout_id: checkoutData.id,
          payment_method: "CREDIT_CARD",
        })
        .eq("id", order.id)
        .eq("public_token", publicToken)
        .eq("payment_status", "pending")
        .is("asaas_checkout_id", null)
        .is("asaas_payment_id", null)
        .select("id")
        .maybeSingle();

    if (updateError || !updatedOrder) {
      console.error(
        "Erro ao vincular checkout ao pedido:",
        updateError?.code ?? "Nenhuma linha atualizada",
      );

      return jsonResponse(
        {
          error: "Não foi possível vincular o checkout ao pedido. Entre em contato com o suporte.",
        },
        500,
      );
    }

    return jsonResponse({
      success: true,
      checkout_id: checkoutData.id,
      checkout_url: buildCheckoutUrl(checkoutData.id),
    });
  } catch (error) {
    console.error(
      "Erro na função create-card-checkout:",
      error instanceof Error ? error.message : "Erro desconhecido",
    );

    return jsonResponse(
      {
        error: "Erro interno ao iniciar pagamento com cartão.",
      },
      500,
    );
  }
});
