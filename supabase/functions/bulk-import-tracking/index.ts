
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const TRACKING_URL = "https://rastreamento.correios.com.br/app/index.php";

type ImportItem = {
  order_id: string;
  tracking_code: string;
};

type ValidatedItem = {
  order_id: string;
  tracking_code: string;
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

function cleanText(value: unknown): string {
  return String(value ?? "").trim();
}

function normalizeTrackingCode(value: unknown): string {
  return cleanText(value).toUpperCase().replace(/\s+/g, "");
}

function isValidUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}

function isValidTrackingCode(value: string): boolean {
  return /^[A-Z]{2}\d{9}[A-Z]{2}$/.test(value);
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

    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse(
        { error: "Configuração interna inválida." },
        500,
      );
    }

    // =====================================================
    // AUTENTICAÇÃO
    // =====================================================

    const authorization = req.headers.get("Authorization");

    if (!authorization?.startsWith("Bearer ")) {
      return jsonResponse({ error: "Não autorizado." }, 401);
    }

    const accessToken = authorization.slice(7).trim();

    if (!accessToken) {
      return jsonResponse({ error: "Não autorizado." }, 401);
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

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(accessToken);

    if (authError || !user) {
      return jsonResponse({ error: "Sessão inválida." }, 401);
    }

    // =====================================================
    // AUTORIZAÇÃO ADMINISTRATIVA
    // =====================================================

    const { data: admin, error: adminError } = await supabase
      .from("admin_users")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (adminError) {
      console.error("Erro ao verificar administrador:", adminError);

      return jsonResponse(
        { error: "Não foi possível validar as permissões." },
        500,
      );
    }

    if (!admin) {
      return jsonResponse({ error: "Acesso negado." }, 403);
    }

    // =====================================================
    // VALIDAÇÃO DO LOTE
    // =====================================================

    const body = await req.json();

    if (!Array.isArray(body?.items)) {
      return jsonResponse(
        { error: "Informe uma lista válida de pedidos." },
        400,
      );
    }

    const rawItems = body.items as ImportItem[];

    if (rawItems.length === 0) {
      return jsonResponse(
        { error: "Nenhum rastreamento foi informado." },
        400,
      );
    }

    if (rawItems.length > 100) {
      return jsonResponse(
        { error: "O limite é de 100 rastreamentos por importação." },
        400,
      );
    }

    const items: ValidatedItem[] = [];
    const orderIds = new Set<string>();
    const trackingCodes = new Set<string>();

    for (let index = 0; index < rawItems.length; index++) {
      const item = rawItems[index];

      const orderId = cleanText(item?.order_id);
      const trackingCode = normalizeTrackingCode(
        item?.tracking_code,
      );

      if (!isValidUuid(orderId)) {
        return jsonResponse(
          {
            error: `Pedido inválido na linha ${index + 1}.`,
          },
          400,
        );
      }

      if (!isValidTrackingCode(trackingCode)) {
        return jsonResponse(
          {
            error: `Código de rastreamento inválido na linha ${index + 1}: ${trackingCode || "vazio"}.`,
          },
          400,
        );
      }

      if (orderIds.has(orderId)) {
        return jsonResponse(
          {
            error: "Um mesmo pedido foi selecionado mais de uma vez.",
            order_id: orderId,
          },
          409,
        );
      }

      if (trackingCodes.has(trackingCode)) {
        return jsonResponse(
          {
            error: "Um código de rastreamento foi repetido no lote.",
            tracking_code: trackingCode,
          },
          409,
        );
      }

      orderIds.add(orderId);
      trackingCodes.add(trackingCode);

      items.push({
        order_id: orderId,
        tracking_code: trackingCode,
      });
    }

    // =====================================================
    // CONSULTA E VALIDAÇÃO DE TODOS OS PEDIDOS
    // =====================================================

    const { data: orders, error: ordersError } = await supabase
      .from("orders")
      .select(`
        id,
        payment_status,
        shipping_status,
        tracking_code
      `)
      .in("id", items.map((item) => item.order_id));

    if (ordersError) {
      console.error("Erro ao consultar pedidos:", ordersError);

      return jsonResponse(
        { error: "Não foi possível consultar os pedidos." },
        500,
      );
    }

    if (!orders || orders.length !== items.length) {
      return jsonResponse(
        {
          error:
            "Um ou mais pedidos não foram encontrados. Nenhuma alteração foi realizada.",
        },
        409,
      );
    }

    const orderMap = new Map(
      orders.map((order) => [order.id, order]),
    );

    for (const item of items) {
      const order = orderMap.get(item.order_id);

      if (!order) {
        return jsonResponse(
          { error: "Pedido não encontrado." },
          404,
        );
      }

      if (order.payment_status !== "paid") {
        return jsonResponse(
          {
            error:
              "Todos os pedidos precisam estar pagos. Nenhuma alteração foi realizada.",
            order_id: item.order_id,
          },
          409,
        );
      }

      if (
        order.shipping_status !== "pending" ||
        order.tracking_code
      ) {
        return jsonResponse(
          {
            error:
              "Um ou mais pedidos já possuem envio iniciado ou código cadastrado. Nenhuma alteração foi realizada.",
            order_id: item.order_id,
          },
          409,
        );
      }
    }

    // =====================================================
    // VERIFICAÇÃO DE CÓDIGOS JÁ UTILIZADOS
    // =====================================================

    const { data: existingCodes, error: existingCodesError } =
      await supabase
        .from("orders")
        .select("id, tracking_code")
        .in("tracking_code", items.map((item) => item.tracking_code));

    if (existingCodesError) {
      console.error(
        "Erro ao verificar códigos existentes:",
        existingCodesError,
      );

      return jsonResponse(
        { error: "Não foi possível verificar os códigos existentes." },
        500,
      );
    }

    if (existingCodes && existingCodes.length > 0) {
      return jsonResponse(
        {
          error:
            "Um ou mais códigos já estão cadastrados em outros pedidos.",
          conflicts: existingCodes,
        },
        409,
      );
    }

    // =====================================================
    // GRAVAÇÃO DOS RASTREAMENTOS
    // =====================================================

    const eventDate = new Date().toISOString();

    const results: Array<{
      order_id: string;
      tracking_code: string;
      success: boolean;
      error?: string;
    }> = [];

    for (const item of items) {
      const { error: updateError } = await supabase
        .from("orders")
        .update({
          tracking_code: item.tracking_code,
          tracking_url: TRACKING_URL,
          shipping_status: "shipped",
          shipped_at: eventDate,
        })
        .eq("id", item.order_id)
        .eq("payment_status", "paid")
        .eq("shipping_status", "pending")
        .is("tracking_code", null);

      if (updateError) {
        console.error(
          "Erro ao atualizar pedido:",
          item.order_id,
          updateError,
        );

        results.push({
          ...item,
          success: false,
          error: "Não foi possível atualizar o pedido.",
        });

        continue;
      }

      const { error: eventError } = await supabase
        .from("order_tracking_events")
        .insert({
          order_id: item.order_id,
          status: "posted",
          description: "Objeto postado e aguardando movimentação.",
          location: null,
          event_date: eventDate,
        });

      if (eventError) {
        console.error(
          "Erro ao registrar histórico:",
          item.order_id,
          eventError,
        );

        results.push({
          ...item,
          success: false,
          error:
            "Pedido atualizado, mas houve falha ao registrar o histórico.",
        });

        continue;
      }

      results.push({
        ...item,
        success: true,
      });
    }

    // =====================================================
    // RESULTADO DA IMPORTAÇÃO
    // =====================================================

    const successCount = results.filter(
      (result) => result.success,
    ).length;

    const errorCount = results.length - successCount;

    return jsonResponse({
      success: errorCount === 0,
      message:
        errorCount === 0
          ? "Todos os rastreamentos foram importados."
          : "A importação foi concluída com ocorrências. Confira os resultados.",
      total: items.length,
      imported: successCount,
      errors: errorCount,
      results,
    });
  } catch (error) {
    console.error("Erro inesperado na importação:", error);

    return jsonResponse(
      { error: "Não foi possível importar os rastreamentos." },
      500,
    );
  }
});
