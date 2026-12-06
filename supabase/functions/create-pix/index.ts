
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

function getBrazilDate() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value]),
  );

  return `${values.year}-${values.month}-${values.day}`;
}

function isValidCpf(value: string) {
  const cpf = value.replace(/\D/g, "");

  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) {
    return false;
  }

  const calculateDigit = (digits: string, factor: number) => {
    let total = 0;

    for (const digit of digits) {
      total += Number(digit) * factor--;
    }

    const result = (total * 10) % 11;
    return result === 10 ? 0 : result;
  };

  const firstDigit = calculateDigit(cpf.substring(0, 9), 10);
  const secondDigit = calculateDigit(cpf.substring(0, 10), 11);

  return (
    firstDigit === Number(cpf[9]) &&
    secondDigit === Number(cpf[10])
  );
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return response({ error: "Método não permitido." }, 405);
  }

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get(
      "SUPABASE_SERVICE_ROLE_KEY",
    );
    const ASAAS_API_KEY = Deno.env.get("ASAAS_API_KEY");

    const ASAAS_API_URL = (
      Deno.env.get("ASAAS_API_URL") ||
      "https://api.asaas.com/v3"
    ).replace(/\/$/, "");

    if (
      !SUPABASE_URL ||
      !SUPABASE_SERVICE_ROLE_KEY ||
      !ASAAS_API_KEY
    ) {
      throw new Error("Configurações do servidor não encontradas.");
    }

    const body = await req.json();

    const orderId = body.order_id;
    const publicToken = body.public_token;

    if (
      typeof orderId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
        .test(orderId)
    ) {
      return response({ error: "Número do pedido inválido." }, 400);
    }

    if (
      typeof publicToken !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
        .test(publicToken)
    ) {
      return response({
        error: "Autorização do pedido inválida.",
      }, 400);
    }

    const encodedOrderId = encodeURIComponent(orderId);
    const encodedPublicToken = encodeURIComponent(publicToken);

    const orderFilter =
      `id=eq.${encodedOrderId}` +
      `&public_token=eq.${encodedPublicToken}`;

    const orderSelect = [
      "id",
      "payment_status",
      "total",
      "customer_cpf",
      "customer_name",
      "customer_email",
      "customer_phone",
      "asaas_customer_id",
      "asaas_payment_id",
      "pix_copy_paste",
      "pix_qr_code_image",
      "pix_expiration_date",
      "pix_generation_started_at",
    ].join(",");

    const supabaseHeaders = {
      apikey: SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
    };

    async function supabaseRequest(
      path: string,
      options: RequestInit = {},
    ): Promise<any> {
      const result = await fetch(
        `${SUPABASE_URL}/rest/v1/${path}`,
        {
          ...options,
          headers: {
            ...supabaseHeaders,
            ...options.headers,
          },
        },
      );

      const text = await result.text();

      let data = null;

      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        data = text;
      }

      if (!result.ok) {
        console.error("Erro Supabase:", result.status);
        throw new Error("Não foi possível atualizar o pedido.");
      }

      return data;
    }

    async function asaasRequest(
      path: string,
      options: RequestInit = {},
    ): Promise<any> {
      const result = await fetch(`${ASAAS_API_URL}${path}`, {
        ...options,
        headers: {
          access_token: ASAAS_API_KEY,
          "Content-Type": "application/json",
          Accept: "application/json",
          "User-Agent": "IntimusCheckout/1.0",
          ...options.headers,
        },
      });

      const text = await result.text();

      let data = null;

      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        data = text;
      }

      if (!result.ok) {
        const asaasErrors = Array.isArray(data?.errors)
          ? data.errors.map((error: any) => ({
              code: error.code,
              description: error.description,
            }))
          : data?.message ?? String(text).slice(0, 500);

        console.error("Erro Asaas:", {
          status: result.status,
          endpoint: path,
          details: asaasErrors,
        });

        throw new Error("Não foi possível processar o pagamento.");
      }

      return data;
    }

    // Localiza o pedido somente quando ID e token correspondem.
    const orders = await supabaseRequest(
      `orders?${orderFilter}&select=${orderSelect}`,
    );

    if (!orders || orders.length === 0) {
      return response({
        error: "Pedido não encontrado ou autorização inválida.",
      }, 404);
    }

    const order = orders[0];

    if (order.payment_status !== "pending") {
      return response({
        error: "Este pedido não está aguardando pagamento.",
      }, 400);
    }

    if (!Number.isInteger(order.total) || order.total <= 0) {
      return response({ error: "Valor do pedido inválido." }, 400);
    }

    const cpf = String(order.customer_cpf || "").replace(/\D/g, "");

    if (!isValidCpf(cpf)) {
      return response({
        error: "O CPF deste pedido está ausente ou é inválido. Faça um novo pedido com um CPF válido.",
      }, 400);
    }

    // Se o PIX já está salvo, devolve os dados existentes.
    if (
      order.asaas_payment_id &&
      order.pix_copy_paste &&
      order.pix_qr_code_image
    ) {
      return response({
        success: true,
        message: "PIX recuperado com sucesso.",
        order_id: order.id,
        payment_id: order.asaas_payment_id,
        pix_copy_paste: order.pix_copy_paste,
        pix_qr_code_image: order.pix_qr_code_image,
        pix_expiration_date: order.pix_expiration_date,
      });
    }

    let lockAcquired = false;
    let paymentId = order.asaas_payment_id;
    let lockTimestamp = "";

    try {
      // Impede duas requisições de criarem cobranças simultaneamente.
      if (!paymentId) {
        lockTimestamp = new Date().toISOString();

        const staleBefore = new Date(
          Date.now() - 5 * 60 * 1000,
        ).toISOString();

        const claimed = await supabaseRequest(
          `orders?${orderFilter}` +
            `&asaas_payment_id=is.null` +
            `&or=(pix_generation_started_at.is.null,pix_generation_started_at.lt.${encodeURIComponent(staleBefore)})` +
            `&select=id`,
          {
            method: "PATCH",
            headers: {
              Prefer: "return=representation",
            },
            body: JSON.stringify({
              pix_generation_started_at: lockTimestamp,
            }),
          },
        );

        if (!claimed || claimed.length === 0) {
          // Outra requisição pode ter criado a cobrança.
          const latestOrders = await supabaseRequest(
            `orders?${orderFilter}&select=asaas_payment_id`,
          );

          const latestOrder = latestOrders?.[0];

          if (latestOrder?.asaas_payment_id) {
            paymentId = latestOrder.asaas_payment_id;
          } else {
            return response({
              error: "O PIX deste pedido está sendo gerado. Aguarde alguns instantes e tente novamente.",
            }, 409);
          }
        } else {
          lockAcquired = true;
        }
      }

      let customerId = order.asaas_customer_id;

      // Cria o cliente somente quando ainda não existe cadastro salvo.
      if (!customerId) {
        const customerPayload: Record<string, unknown> = {
          name: order.customer_name,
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

        customerId = customer.id;

        if (!customerId) {
          throw new Error("O Asaas não retornou o cadastro do cliente.");
        }

        await supabaseRequest(
          `orders?${orderFilter}`,
          {
            method: "PATCH",
            body: JSON.stringify({
              asaas_customer_id: customerId,
            }),
          },
        );
      }

      // Recupera uma cobrança anterior caso a execução tenha falhado
      // depois da criação no Asaas e antes de salvar o ID no Supabase.
      if (!paymentId) {
        const existingPayments = await asaasRequest(
          `/payments?externalReference=${encodeURIComponent(order.id)}`,
          { method: "GET" },
        );

        const existingPayment = Array.isArray(existingPayments?.data)
          ? existingPayments.data.find(
              (item: any) =>
                item.billingType === "PIX" &&
                item.externalReference === order.id &&
                !["DELETED", "REFUNDED"].includes(item.status),
            )
          : null;

        if (existingPayment?.id) {
          paymentId = existingPayment.id;
        }
      }

      // Cria a cobrança somente se não encontrou uma anterior.
      if (!paymentId) {
        const payment = await asaasRequest("/payments", {
          method: "POST",
          body: JSON.stringify({
            customer: customerId,
            billingType: "PIX",
            value: Number((order.total / 100).toFixed(2)),
            dueDate: getBrazilDate(),
            description: `Pedido Intimus ${order.id}`,
            externalReference: order.id,
          }),
        });

        paymentId = payment.id;

        if (!paymentId) {
          throw new Error("O Asaas não retornou o ID da cobrança.");
        }
      }

      // Salva o ID da cobrança imediatamente.
      await supabaseRequest(
        `orders?${orderFilter}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            asaas_payment_id: paymentId,
            payment_method: "PIX",
            pix_generation_started_at: null,
          }),
        },
      );

      lockAcquired = false;

      // Recupera o QR Code e o código PIX copia e cola.
      const pix = await asaasRequest(
        `/payments/${encodeURIComponent(paymentId)}/pixQrCode`,
        { method: "GET" },
      );

      if (!pix?.payload || !pix?.encodedImage) {
        throw new Error("O Asaas não retornou os dados do PIX.");
      }

      // Salva os dados do PIX no pedido.
      await supabaseRequest(
        `orders?${orderFilter}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            pix_copy_paste: pix.payload,
            pix_qr_code_image: pix.encodedImage,
            pix_expiration_date: pix.expirationDate,
          }),
        },
      );

      return response({
        success: true,
        message: "PIX gerado com sucesso.",
        order_id: order.id,
        payment_id: paymentId,
        pix_copy_paste: pix.payload,
        pix_qr_code_image: pix.encodedImage,
        pix_expiration_date: pix.expirationDate,
      });
    } catch (error) {
      // Libera o bloqueio se a execução falhar antes de salvar a cobrança.
      if (lockAcquired && lockTimestamp) {
        try {
          await supabaseRequest(
            `orders?${orderFilter}&pix_generation_started_at=eq.${encodeURIComponent(lockTimestamp)}`,
            {
              method: "PATCH",
              body: JSON.stringify({
                pix_generation_started_at: null,
              }),
            },
          );
        } catch (releaseError) {
          console.error(
            "Não foi possível liberar o bloqueio:",
            releaseError,
          );
        }
      }

      throw error;
    }
  } catch (error) {
    console.error("Erro create-pix:", error);

    return response({
      error: error instanceof Error
        ? error.message
        : "Erro interno ao gerar PIX.",
    }, 500);
  }
});

