
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const allowedStatuses = [
  "pending",
  "posted",
  "in_transit",
  "out_for_delivery",
  "delivered",
  "returned",
  "exception",
] as const;

type TrackingStatus = (typeof allowedStatuses)[number];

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
    // VALIDAÇÃO DOS DADOS
    // =====================================================

    const body = await req.json();

    const orderId = cleanText(body?.order_id);
    const trackingCode = cleanText(body?.tracking_code);
    const trackingUrl = cleanText(body?.tracking_url);
    const status = cleanText(body?.status) as TrackingStatus;
    const description = cleanText(body?.description);
    const location = cleanText(body?.location);
    const eventDateInput = cleanText(body?.event_date);

    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    if (!uuidRegex.test(orderId)) {
      return jsonResponse({ error: "Pedido inválido." }, 400);
    }

    if (!allowedStatuses.includes(status)) {
      return jsonResponse({ error: "Status inválido." }, 400);
    }

    if (!description || description.length > 500) {
      return jsonResponse(
        { error: "Informe uma descrição válida." },
        400,
      );
    }

    if (trackingCode.length > 100) {
      return jsonResponse(
        { error: "Código de rastreamento inválido." },
        400,
      );
    }

    if (trackingUrl) {
      try {
        const parsedUrl = new URL(trackingUrl);

        if (
          parsedUrl.protocol !== "https:" &&
          parsedUrl.protocol !== "http:"
        ) {
          throw new Error("URL inválida");
        }
      } catch {
        return jsonResponse(
          { error: "Link de rastreamento inválido." },
          400,
        );
      }
    }

    if (status !== "pending" && !trackingCode) {
      return jsonResponse(
        {
          error:
            "Informe o código de rastreamento antes de registrar o envio.",
        },
        400,
      );
    }

    const eventDate = eventDateInput
      ? new Date(eventDateInput)
      : new Date();

    if (Number.isNaN(eventDate.getTime())) {
      return jsonResponse(
        { error: "Data da movimentação inválida." },
        400,
      );
    }

    // =====================================================
    // CONSULTA DO PEDIDO
    // =====================================================

    const { data: order, error: orderError } = await supabase
      .from("orders")
      .select(`
        id,
        payment_status,
        tracking_code,
        tracking_url,
        shipped_at,
        delivered_at
      `)
      .eq("id", orderId)
      .maybeSingle();

    if (orderError) {
      console.error("Erro ao consultar pedido:", orderError);

      return jsonResponse(
        { error: "Não foi possível consultar o pedido." },
        500,
      );
    }

    if (!order) {
      return jsonResponse({ error: "Pedido não encontrado." }, 404);
    }

    if (order.payment_status !== "paid") {
      return jsonResponse(
        {
          error:
            "Não é possível atualizar o envio de um pedido não pago.",
        },
        409,
      );
    }

    // =====================================================
    // ATUALIZAÇÃO DO ENVIO
    // =====================================================

    const shippingStatus =
      status === "pending"
        ? "pending"
        : status === "delivered"
          ? "delivered"
          : "shipped";

    const updateData: Record<string, unknown> = {
      shipping_status: shippingStatus,
    };

    if (trackingCode) {
      updateData.tracking_code = trackingCode;
    }

    if (trackingUrl) {
      updateData.tracking_url = trackingUrl;
    }

    if (status === "posted" && !order.shipped_at) {
      updateData.shipped_at = eventDate.toISOString();
    }

    if (status === "delivered") {
      updateData.delivered_at = eventDate.toISOString();
    }

    const { error: updateError } = await supabase
      .from("orders")
      .update(updateData)
      .eq("id", orderId);

    if (updateError) {
      console.error("Erro ao atualizar envio:", updateError);

      return jsonResponse(
        { error: "Não foi possível atualizar o envio." },
        500,
      );
    }

    // =====================================================
    // REGISTRO DO HISTÓRICO
    // =====================================================

    const { data: event, error: eventError } = await supabase
      .from("order_tracking_events")
      .insert({
        order_id: orderId,
        status,
        description,
        location: location || null,
        event_date: eventDate.toISOString(),
      })
      .select("id, status, description, location, event_date")
      .single();

    if (eventError) {
      console.error("Erro ao registrar movimentação:", eventError);

      return jsonResponse(
        {
          error:
            "O envio foi atualizado, mas não foi possível registrar o histórico. Verifique o pedido no painel.",
        },
        500,
      );
    }

    return jsonResponse({
      success: true,
      message: "Rastreamento atualizado com sucesso.",
      event,
    });
  } catch (error) {
    console.error("Erro inesperado:", error);

    return jsonResponse(
      { error: "Não foi possível atualizar o rastreamento." },
      500,
    );
  }
});
