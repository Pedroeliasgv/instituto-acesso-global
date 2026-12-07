
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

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

    const asaasApiUrl = (
      Deno.env.get("ASAAS_API_URL") ||
      "https://api-sandbox.asaas.com/v3"
    ).replace(/\/+$/, "");

    if (!supabaseUrl || !serviceRoleKey || !asaasApiKey) {
      throw new Error("Configurações obrigatórias não encontradas.");
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    async function asaasRequest(
      path: string,
      options: RequestInit = {},
    ): Promise<any> {
      const response = await fetch(`${asaasApiUrl}${path}`, {
        ...options,
        headers: {
          access_token: asaasApiKey,
          "Content-Type": "application/json",
          Accept: "application/json",
          "User-Agent": "IntimusCheckout/1.0",
          ...options.headers,
        },
      });

      const responseText = await response.text();
      let data: any = null;

      try {
        data = responseText ? JSON.parse(responseText) : null;
      } catch {
        data = responseText;
      }

      if (!response.ok) {
        console.error("Erro Asaas:", {
          status: response.status,
          endpoint: path,
          errors: data?.errors ?? data?.message,
        });

        throw new Error("Não foi possível criar o Checkout no Asaas.");
      }

      return data;
    }

    const body = await req.json();
    const orderId = body?.order_id;
    const publicToken = body?.public_token;

    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    if (
      typeof orderId !== "string" ||
      !uuidRegex.test(orderId) ||
      typeof publicToken !== "string" ||
      !uuidRegex.test(publicToken)
    ) {
      return jsonResponse(
        { error: "Pedido ou autorização inválida." },
        400,
      );
    }

    const { data: order, error: orderError } = await supabase
      .from("orders")
      .select(`
        id,
        total,
        payment_status,
        asaas_payment_id,
        asaas_checkout_id,
        asaas_customer_id,
        customer_name,
        customer_email,
        customer_phone,
        customer_cpf
      `)
      .eq("id", orderId)
      .eq("public_token", publicToken)
      .maybeSingle();

    if (orderError || !order) {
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
        { error: "Este pedido já possui uma cobrança vinculada." },
        409,
      );
    }

    const totalCents = Number(order.total);

    if (!Number.isSafeInteger(totalCents) || totalCents <= 0) {
      return jsonResponse({ error: "Valor do pedido inválido." }, 400);
    }

    const checkoutBaseUrl = asaasApiUrl.includes("sandbox")
      ? "https://sandbox.asaas.com/checkoutSession/show?id="
      : "https://asaas.com/checkoutSession/show?id=";

    // Reutiliza o Checkout se o cliente tentar novamente.
    if (order.asaas_checkout_id) {
      const checkoutUrl = `${checkoutBaseUrl}${encodeURIComponent(order.asaas_checkout_id)}`;

      return jsonResponse({
        success: true,
        checkout_id: order.asaas_checkout_id,
        checkout_url: checkoutUrl,
      });
    }

    const cpf = String(order.customer_cpf ?? "").replace(/\D/g, "");

    if (cpf.length !== 11 && cpf.length !== 14) {
      return jsonResponse({ error: "CPF ou CNPJ inválido." }, 400);
    }

    let customerId = order.asaas_customer_id;

    if (!customerId) {
      const customerPayload: Record<string, unknown> = {
        name: String(order.customer_name ?? "").trim(),
        email: order.customer_email,
        cpfCnpj: cpf,
        externalReference: order.id,
      };

      if (order.customer_phone) {
        customerPayload.mobilePhone = String(
          order.customer_phone,
        ).replace(/\D/g, "");
      }

      const customer = await asaasRequest("/customers", {
        method: "POST",
        body: JSON.stringify(customerPayload),
      });

      customerId = customer?.id;

      if (!customerId) {
        throw new Error("O Asaas não retornou o cadastro do cliente.");
      }

      const { error: customerUpdateError } = await supabase
        .from("orders")
        .update({ asaas_customer_id: customerId })
        .eq("id", order.id)
        .eq("public_token", publicToken);

      if (customerUpdateError) {
        throw new Error("Não foi possível salvar o cadastro do cliente.");
      }
    }

    const siteUrl = "https://www.institutoacessoglobal.com.br";

    const checkoutPayload = {
      billingTypes: ["CREDIT_CARD"],
      chargeTypes: ["DETACHED", "INSTALLMENT"],
      minutesToExpire: 60,
      externalReference: order.id,
      customer: customerId,
      callback: {
        successUrl: `${siteUrl}/checkout?payment=success`,
        cancelUrl: `${siteUrl}/checkout?payment=cancelled`,
        expiredUrl: `${siteUrl}/checkout?payment=expired`,
      },
      items: [
        {
          name: "Intimus — 10 passos para ter mais intimidade com Deus",
          description: "Pedido Intimus, incluindo frete",
          quantity: 1,
          value: totalCents / 100,
        },
      ],
      installment: {
        maxInstallmentCount: 6,
      },
    };

    const checkout = await asaasRequest("/checkouts", {
      method: "POST",
      body: JSON.stringify(checkoutPayload),
    });

    if (!checkout?.id) {
      throw new Error("O Asaas não retornou o ID do Checkout.");
    }

    const checkoutUrl =
      checkout.link ||
      `${checkoutBaseUrl}${encodeURIComponent(checkout.id)}`;

    const { data: updatedOrder, error: updateError } = await supabase
      .from("orders")
      .update({
        asaas_checkout_id: checkout.id,
        payment_url: checkoutUrl,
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
      console.error("Erro ao vincular Checkout:", updateError?.code);

      return jsonResponse(
        { error: "Não foi possível vincular o Checkout ao pedido." },
        409,
      );
    }

    return jsonResponse({
      success: true,
      checkout_id: checkout.id,
      checkout_url: checkoutUrl,
    });
  } catch (error) {
    console.error(
      "Erro na função create-card-checkout:",
      error instanceof Error ? error.message : "Erro desconhecido",
    );

    return jsonResponse(
      { error: "Erro interno ao iniciar pagamento com cartão." },
      500,
    );
  }
});
