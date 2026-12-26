
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { sendGmail } from "../_shared/gmail.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, asaas-access-token",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type PaymentStatus =
  | "pending"
  | "paid"
  | "failed"
  | "refunded"
  | "disputed";

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}

function moneyToCents(value: unknown): number | null {
  const numberValue = Number(value);

  if (!Number.isFinite(numberValue) || numberValue < 0) {
    return null;
  }

  return Math.round(numberValue * 100);
}

function safeString(value: unknown): string {
  return String(value ?? "").trim();
}

// =====================================================
// E-MAIL DE CONFIRMAÇÃO
// =====================================================

function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, (char) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[char];
  });
}

async function sendPaymentConfirmation(order: {
  id: string | number;
  customer_name: string;
  customer_email: string;
  quantity: number;
  total: number;
}) {
  try {
    const name = escapeHtml(order.customer_name);
    const quantity = Number(order.quantity);

    const total = (Number(order.total) / 100).toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    });

    await sendGmail({
      to: order.customer_email,
      subject: "Pagamento confirmado — Instituto Acesso Global",
      html: `
        <div style="font-family: Arial, sans-serif; color: #222; max-width: 600px; margin: 0 auto; line-height: 1.6;">
          <h2 style="color: #222;">Pagamento confirmado!</h2>

          <p>Olá, ${name}!</p>

          <p>
            Recebemos a confirmação do pagamento do seu pedido do livro
            <strong>Intimus — 10 passos para ter mais intimidade com Deus</strong>.
          </p>

          <div style="background: #f5f5f5; padding: 18px; border-radius: 8px; margin: 20px 0;">
            <p><strong>Pedido:</strong> #${escapeHtml(order.id)}</p>
            <p><strong>Quantidade:</strong> ${quantity} livro(s)</p>
            <p><strong>Total pago:</strong> ${total}</p>
          </div>

          <p>
            Seu pedido seguirá para preparação e envio.
            Avisaremos por e-mail quando ele for postado.
          </p>

          <p>Obrigado pela confiança!</p>

          <p><strong>Instituto Acesso Global</strong></p>
        </div>
      `,
    });

    console.log("E-mail de confirmação enviado:", order.id);
  } catch (error) {
    // A falha no e-mail não pode interromper a confirmação do pagamento.
    console.error("Falha ao enviar confirmação do pedido:", {
      orderId: order.id,
      error: error instanceof Error ? error.message : "Erro desconhecido",
    });
  }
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
    const webhookToken = Deno.env.get("ASAAS_WEBHOOK_TOKEN");

    if (!supabaseUrl || !serviceRoleKey || !webhookToken) {
      console.error("Configurações obrigatórias ausentes.");

      return jsonResponse(
        { error: "Configuração interna inválida." },
        500,
      );
    }

    const receivedToken = req.headers.get("asaas-access-token");

    if (!receivedToken || receivedToken !== webhookToken) {
      return jsonResponse({ error: "Não autorizado." }, 401);
    }

    const payload = await req.json();
    const event = safeString(payload?.event);

    if (!event) {
      return jsonResponse({ error: "Evento não informado." }, 400);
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

    // =====================================================
    // CHECKOUT DE CARTÃO
    // =====================================================

    if (event === "CHECKOUT_PAID") {
      const checkout = payload?.checkout;
      const checkoutId = safeString(checkout?.id);

      if (!checkoutId || checkout?.status !== "PAID") {
        return jsonResponse({ error: "Checkout inválido." }, 400);
      }

      const items = Array.isArray(checkout?.items)
        ? checkout.items
        : [];

      if (items.length === 0) {
        return jsonResponse(
          { error: "Itens do checkout ausentes." },
          400,
        );
      }

      let checkoutTotalCents = 0;

      for (const item of items) {
        const quantity = Number(item?.quantity);
        const itemValueCents = moneyToCents(item?.value);

        if (
          !Number.isSafeInteger(quantity) ||
          quantity <= 0 ||
          itemValueCents === null
        ) {
          return jsonResponse(
            { error: "Item do checkout inválido." },
            400,
          );
        }

        checkoutTotalCents += quantity * itemValueCents;
      }

      if (!Number.isSafeInteger(checkoutTotalCents)) {
        return jsonResponse(
          { error: "Total do checkout inválido." },
          400,
        );
      }

      const { data: order, error: orderError } = await supabase
        .from("orders")
        .select(
          "id, total, payment_status, payment_method, asaas_checkout_id, customer_name, customer_email, quantity",
        )
        .eq("asaas_checkout_id", checkoutId)
        .maybeSingle();

      if (orderError) {
        console.error("Erro ao localizar pedido do cartão:", orderError);

        return jsonResponse(
          { error: "Erro ao consultar pedido." },
          500,
        );
      }

      if (!order) {
        console.error("Pedido não encontrado para checkout:", checkoutId);

        return jsonResponse(
          { error: "Pedido não encontrado." },
          404,
        );
      }

      if (
        checkout?.externalReference &&
        safeString(checkout.externalReference) !== String(order.id)
      ) {
        return jsonResponse(
          { error: "Referência do pedido inválida." },
          400,
        );
      }

      if (checkoutTotalCents !== Number(order.total)) {
        console.error("Divergência no checkout:", {
          orderId: order.id,
          expectedTotal: order.total,
          receivedTotal: checkoutTotalCents,
        });

        return jsonResponse(
          { error: "Valor do checkout divergente." },
          400,
        );
      }

      if (order.payment_status === "paid") {
        return jsonResponse({
          received: true,
          already_paid: true,
          order_id: order.id,
        });
      }

      if (order.payment_status !== "pending") {
        return jsonResponse({
          received: true,
          ignored: true,
          reason: "Pedido não está pendente.",
          order_id: order.id,
        });
      }

      const { data: updatedOrder, error: updateError } = await supabase
        .from("orders")
        .update({
          payment_status: "paid",
          payment_method: "CREDIT_CARD",
        })
        .eq("id", order.id)
        .eq("asaas_checkout_id", checkoutId)
        .eq("payment_status", "pending")
        .select("id")
        .maybeSingle();

      if (updateError) {
        console.error("Erro ao confirmar checkout:", updateError);

        return jsonResponse(
          { error: "Erro ao atualizar pedido." },
          500,
        );
      }

      if (!updatedOrder) {
        const { data: currentOrder, error: currentError } = await supabase
          .from("orders")
          .select("payment_status")
          .eq("id", order.id)
          .maybeSingle();

        if (currentError) {
          return jsonResponse(
            { error: "Erro ao verificar pedido." },
            500,
          );
        }

        return jsonResponse({
          received: true,
          already_processed: currentOrder?.payment_status === "paid",
          ignored: currentOrder?.payment_status !== "paid",
          order_id: order.id,
        });
      }

      // Só envia depois da confirmação efetiva no banco.
      if (order.customer_email) {
        await sendPaymentConfirmation(order);
      }

      return jsonResponse({
        received: true,
        paid: true,
        order_id: order.id,
      });
    }

    // =====================================================
    // EVENTOS DE PAGAMENTO: PIX E CARTÃO
    // =====================================================

    const payment = payload?.payment;

    const paymentId = safeString(payment?.id);
    const checkoutSession = safeString(payment?.checkoutSession);
    const externalReference = safeString(payment?.externalReference);

    if (event === "PAYMENT_PARTIALLY_REFUNDED") {
      console.warn(
        "Reembolso parcial recebido; requer tratamento específico.",
      );

      return jsonResponse({
        received: true,
        ignored: true,
        reason: "Reembolso parcial não altera o status integral do pedido.",
      });
    }

    const eventStatusMap: Record<string, PaymentStatus> = {
      PAYMENT_CONFIRMED: "paid",
      PAYMENT_RECEIVED: "paid",

      PAYMENT_CREATED: "pending",
      PAYMENT_UPDATED: "pending",
      PAYMENT_AWAITING_RISK_ANALYSIS: "pending",

      PAYMENT_OVERDUE: "failed",
      PAYMENT_DELETED: "failed",

      PAYMENT_REFUNDED: "refunded",

      PAYMENT_CHARGEBACK_REQUESTED: "disputed",
      PAYMENT_CHARGEBACK_DISPUTE: "disputed",
    };

    const newStatus = eventStatusMap[event];

    if (!newStatus) {
      return jsonResponse({
        received: true,
        ignored: true,
        event,
      });
    }

    if (!paymentId) {
      return jsonResponse(
        { error: "ID do pagamento ausente." },
        400,
      );
    }

    // =====================================================
    // LOCALIZAÇÃO DO PEDIDO
    // =====================================================

    let { data: order, error: orderError } = await supabase
      .from("orders")
      .select(
        "id, total, payment_status, payment_method, asaas_payment_id, asaas_checkout_id, customer_name, customer_email, quantity",
      )
      .eq("asaas_payment_id", paymentId)
      .maybeSingle();

    if (orderError) {
      console.error("Erro ao consultar pagamento:", orderError);

      return jsonResponse(
        { error: "Erro ao consultar pedido." },
        500,
      );
    }

    // Busca pela sessão de checkout.
    if (!order && checkoutSession) {
      const result = await supabase
        .from("orders")
        .select(
          "id, total, payment_status, payment_method, asaas_payment_id, asaas_checkout_id, customer_name, customer_email, quantity",
        )
        .eq("asaas_checkout_id", checkoutSession)
        .maybeSingle();

      order = result.data;
      orderError = result.error;

      if (orderError) {
        console.error("Erro ao consultar sessão de checkout:", orderError);

        return jsonResponse(
          { error: "Erro ao consultar pedido." },
          500,
        );
      }
    }

    // Busca pela referência interna.
    if (!order && externalReference) {
      const result = await supabase
        .from("orders")
        .select(
          "id, total, payment_status, payment_method, asaas_payment_id, asaas_checkout_id, customer_name, customer_email, quantity",
        )
        .eq("id", externalReference)
        .maybeSingle();

      order = result.data;
      orderError = result.error;

      if (orderError) {
        console.error("Erro ao consultar referência:", orderError);

        return jsonResponse(
          { error: "Erro ao consultar pedido." },
          500,
        );
      }
    }

    if (!order) {
      console.error("Pedido não encontrado:", {
        paymentId,
        checkoutSession: checkoutSession || null,
        externalReference: externalReference || null,
        event,
      });

      return jsonResponse(
        { error: "Pedido não encontrado." },
        404,
      );
    }

    // =====================================================
    // VALIDAÇÃO DE VÍNCULO
    // =====================================================

    if (
      externalReference &&
      externalReference !== String(order.id)
    ) {
      return jsonResponse(
        { error: "Referência do pedido inválida." },
        400,
      );
    }

    if (
      checkoutSession &&
      order.asaas_checkout_id &&
      order.asaas_checkout_id !== checkoutSession
    ) {
      return jsonResponse(
        { error: "Sessão de checkout divergente." },
        400,
      );
    }

    if (
      order.asaas_payment_id &&
      order.asaas_payment_id !== paymentId
    ) {
      console.error("Pedido vinculado a outro pagamento:", {
        orderId: order.id,
      });

      return jsonResponse(
        { error: "Pedido já vinculado a outro pagamento." },
        409,
      );
    }

    // =====================================================
    // VALIDAÇÃO DO VALOR
    // =====================================================

    if (newStatus === "paid") {
      const receivedAmountCents = moneyToCents(payment?.value);

      if (
        receivedAmountCents === null ||
        receivedAmountCents !== Number(order.total)
      ) {
        console.error("Divergência no valor do pagamento:", {
          orderId: order.id,
          expected: order.total,
          received: receivedAmountCents,
        });

        return jsonResponse(
          { error: "Valor do pagamento divergente." },
          400,
        );
      }
    }

    // Associa a cobrança quando o checkout já confirmou o pedido.
    // Não altera o status e, portanto, não dispara nova baixa de estoque.
    if (order.payment_status === "paid" && newStatus === "paid") {
      if (order.asaas_payment_id === paymentId) {
        return jsonResponse({
          received: true,
          already_processed: true,
          order_id: order.id,
        });
      }

      if (!order.asaas_payment_id) {
        const { data: linkedOrder, error: linkError } = await supabase
          .from("orders")
          .update({ asaas_payment_id: paymentId })
          .eq("id", order.id)
          .eq("payment_status", "paid")
          .is("asaas_payment_id", null)
          .select("id")
          .maybeSingle();

        if (linkError) {
          console.error("Erro ao associar cobrança ao pedido:", linkError);

          return jsonResponse(
            { error: "Erro ao associar cobrança." },
            500,
          );
        }

        return jsonResponse({
          received: true,
          payment_linked: Boolean(linkedOrder),
          already_processed: !linkedOrder,
          order_id: order.id,
        });
      }
    }

    // =====================================================
    // PROTEÇÃO CONTRA EVENTOS FORA DE ORDEM
    // =====================================================

    const allowedPreviousStatuses: Record<PaymentStatus, PaymentStatus[]> = {
      paid: ["pending", "failed"],
      pending: ["pending"],
      failed: ["pending"],
      refunded: ["paid"],
      disputed: ["paid"],
    };

    const allowedStatuses = allowedPreviousStatuses[newStatus];

    if (!allowedStatuses.includes(order.payment_status as PaymentStatus)) {
      return jsonResponse({
        received: true,
        ignored: true,
        reason: "Transição de pagamento não permitida.",
        current_status: order.payment_status,
        received_status: newStatus,
        order_id: order.id,
      });
    }

    // =====================================================
    // ATUALIZAÇÃO ATÔMICA DO PEDIDO
    // =====================================================

    const isCardPayment =
      Boolean(checkoutSession) ||
      order.payment_method === "CREDIT_CARD" ||
      Boolean(order.asaas_checkout_id);

    const updateData: Record<string, unknown> = {
      payment_status: newStatus,
      asaas_payment_id: paymentId,
    };

    if (isCardPayment) {
      updateData.payment_method = "CREDIT_CARD";
    }

    let updateQuery = supabase
      .from("orders")
      .update(updateData)
      .eq("id", order.id)
      .in("payment_status", allowedStatuses);

    // Impede substituir um pagamento já associado.
    if (order.asaas_payment_id) {
      updateQuery = updateQuery.eq(
        "asaas_payment_id",
        paymentId,
      );
    } else {
      updateQuery = updateQuery.is("asaas_payment_id", null);
    }

    const { data: updatedOrder, error: updateError } = await updateQuery
      .select("id")
      .maybeSingle();

    if (updateError) {
      console.error("Erro ao atualizar pedido:", updateError);

      return jsonResponse(
        { error: "Erro ao atualizar pedido." },
        500,
      );
    }

    if (!updatedOrder) {
      const { data: currentOrder, error: currentError } = await supabase
        .from("orders")
        .select("payment_status, asaas_payment_id")
        .eq("id", order.id)
        .maybeSingle();

      if (currentError) {
        return jsonResponse(
          { error: "Erro ao verificar pedido." },
          500,
        );
      }

      return jsonResponse({
        received: true,
        ignored: true,
        reason: "Pedido já atualizado ou transição concorrente.",
        current_status: currentOrder?.payment_status,
        order_id: order.id,
      });
    }

    console.log("Pedido atualizado pelo webhook:", {
      orderId: order.id,
      event,
      paymentStatus: newStatus,
      paymentId,
    });

  
    if (newStatus === "paid" && order.customer_email) {
      await sendPaymentConfirmation(order);
    }

    return jsonResponse({
      received: true,
      updated: true,
      order_id: order.id,
      payment_status: newStatus,
    });
  } catch (error) {
    console.error("Erro no webhook Asaas:", error);

    return jsonResponse(
      { error: "Erro interno no webhook." },
      500,
    );
  }
});
