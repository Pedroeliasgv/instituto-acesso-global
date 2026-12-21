
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const uuidRegex =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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

function normalizeCpf(value: unknown): string {
  return String(value ?? "").replace(/\D/g, "");
}

function normalizeEmail(value: unknown): string {
  return String(value ?? "").trim().toLowerCase();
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
      console.error("Configuração do Supabase ausente.");
      return jsonResponse(
        { error: "Não foi possível realizar a consulta." },
        500,
      );
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const body = await req.json();
    const token = cleanText(body?.token);
    const cpf = normalizeCpf(body?.cpf);
    const email = normalizeEmail(body?.email);

    let orders: any[] = [];

    // Consulta por token público: mantém o comportamento anterior.
    if (token) {
      if (!uuidRegex.test(token)) {
        return jsonResponse(
          { error: "Link de rastreamento inválido ou incompleto." },
          400,
        );
      }

      const { data: order, error } = await supabase
        .from("orders")
        .select(
          "id, shipping_status, tracking_code, tracking_url, shipped_at, delivered_at, created_at",
        )
        .eq("public_token", token)
        .eq("payment_status", "paid")
        .maybeSingle();

      if (error) {
        console.error("Erro na consulta por token:", error);
        return jsonResponse(
          { error: "Não foi possível consultar o pedido." },
          500,
        );
      }

      if (!order) {
        return jsonResponse(
          { error: "Pedido não encontrado. Verifique os dados e tente novamente." },
          404,
        );
      }

      orders = [order];
    } else {
      // Consulta de todos os pedidos por CPF e e-mail.
      if (!cpf || !email) {
        return jsonResponse(
          { error: "Informe seu CPF e seu e-mail para consultar os pedidos." },
          400,
        );
      }

      if (cpf.length !== 11) {
        return jsonResponse(
          { error: "CPF ou e-mail não corresponde a um pedido." },
          400,
        );
      }

      if (
        email.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      ) {
        return jsonResponse(
          { error: "CPF ou e-mail não corresponde a um pedido." },
          400,
        );
      }

      const { data, error } = await supabase
        .from("orders")
        .select(
          "id, shipping_status, tracking_code, tracking_url, shipped_at, delivered_at, created_at",
        )
        .eq("customer_cpf", cpf)
        .eq("customer_email", email)
        .eq("payment_status", "paid")
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Erro na consulta por CPF e e-mail:", error);
        return jsonResponse(
          { error: "Não foi possível consultar os pedidos." },
          500,
        );
      }

      if (!data || data.length === 0) {
        return jsonResponse(
          {
            error:
              "Não encontramos pedidos pagos com esses dados. Confira seu CPF e e-mail e tente novamente.",
          },
          404,
        );
      }

      orders = data;
    }

    // Busca os históricos de todos os pedidos encontrados.
    const orderIds = orders.map((order) => order.id);

    const { data: events, error: eventsError } = await supabase
      .from("order_tracking_events")
      .select("id, order_id, status, description, location, event_date")
      .in("order_id", orderIds)
      .order("event_date", { ascending: true });

    if (eventsError) {
      console.error("Erro ao carregar histórico:", eventsError);
      return jsonResponse(
        { error: "Não foi possível carregar o histórico dos envios." },
        500,
      );
    }

    // Associa cada histórico ao seu respectivo pedido.
    const ordersWithEvents = orders.map((order) => ({
      ...order,
      events: (events ?? []).filter(
        (event) => event.order_id === order.id,
      ),
    }));

    return jsonResponse({
      success: true,
      orders: ordersWithEvents,
    });
  } catch (error) {
    console.error("Erro inesperado:", error);

    return jsonResponse(
      { error: "Não foi possível realizar a consulta." },
      500,
    );
  }
});
