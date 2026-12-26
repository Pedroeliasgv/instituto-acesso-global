
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const CAMPAIGN_KEY = "intimus-relacionamento-dez-2026";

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

    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse({ error: "Configuração interna incompleta." }, 500);
    }

    const authorization = req.headers.get("Authorization");

    if (!authorization?.startsWith("Bearer ")) {
      return jsonResponse({ error: "Não autorizado." }, 401);
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const accessToken = authorization.slice(7).trim();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(accessToken);

    if (authError || !user) {
      return jsonResponse({ error: "Sessão inválida." }, 401);
    }

    const { data: admin, error: adminError } = await supabase
      .from("admin_users")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (adminError) {
      return jsonResponse({
        error: "Erro ao verificar permissão administrativa.",
      }, 500);
    }

    if (!admin) {
      return jsonResponse({ error: "Acesso negado." }, 403);
    }

    let body: { action?: string } = {};

    try {
      body = await req.json();
    } catch {
      return jsonResponse({ error: "Corpo da requisição inválido." }, 400);
    }

    if (body.action !== "preview") {
      return jsonResponse({
        error: "Nesta versão, somente a simulação está disponível.",
        available_action: "preview",
      }, 400);
    }

    // Busca pedidos pagos, enviados e com consentimento.
    const { data: orders, error: ordersError } = await supabase
      .from("orders")
      .select(`
        id,
        customer_name,
        customer_email,
        marketing_consent,
        payment_status,
        shipping_status,
        created_at
      `)
      .eq("payment_status", "paid")
      .eq("shipping_status", "shipped")
      .eq("marketing_consent", true)
      .not("customer_email", "is", null)
      .order("created_at", { ascending: false });

    if (ordersError) {
      console.error("Erro ao consultar pedidos:", ordersError);
      return jsonResponse({ error: "Erro ao consultar pedidos." }, 500);
    }

    const normalizedOrders = new Map<string, {
      id: string;
      name: string;
      email: string;
    }>();

    for (const order of orders || []) {
      const email = order.customer_email?.trim().toLowerCase();

      if (!email) continue;

      // Um destinatário por endereço de e-mail.
      if (!normalizedOrders.has(email)) {
        normalizedOrders.set(email, {
          id: order.id,
          name: order.customer_name || "Cliente",
          email,
        });
      }
    }

    const emails = Array.from(normalizedOrders.keys());

    if (emails.length === 0) {
      return jsonResponse({
        success: true,
        mode: "preview",
        campaign: CAMPAIGN_KEY,
        total_eligible: 0,
        recipients: [],
        message: "Nenhum destinatário elegível encontrado.",
        emails_sent: 0,
      });
    }

    // Busca quem já solicitou descadastro.
    const { data: unsubscribes, error: unsubscribeError } = await supabase
      .from("marketing_unsubscribes")
      .select("customer_email");

    if (unsubscribeError) {
      console.error("Erro ao consultar descadastros:", unsubscribeError);
      return jsonResponse({ error: "Erro ao consultar descadastros." }, 500);
    }

    const unsubscribedEmails = new Set(
      (unsubscribes || []).map((item) =>
        item.customer_email.trim().toLowerCase()
      ),
    );

    // Busca quem já recebeu esta campanha.
    const { data: previousSends, error: sendsError } = await supabase
      .from("marketing_campaign_sends")
      .select("customer_email")
      .eq("campaign_key", CAMPAIGN_KEY);

    if (sendsError) {
      console.error("Erro ao consultar histórico:", sendsError);
      return jsonResponse({ error: "Erro ao consultar histórico de envios." }, 500);
    }

    const alreadySentEmails = new Set(
      (previousSends || []).map((item) =>
        item.customer_email.trim().toLowerCase()
      ),
    );

    const recipients = Array.from(normalizedOrders.values())
      .filter((recipient) =>
        !unsubscribedEmails.has(recipient.email) &&
        !alreadySentEmails.has(recipient.email)
      )
      .map((recipient) => ({
        name: recipient.name,
        email: recipient.email,
        order_id: recipient.id,
      }));

    return jsonResponse({
      success: true,
      mode: "preview",
      campaign: CAMPAIGN_KEY,
      total_orders_found: (orders || []).length,
      unique_emails_found: normalizedOrders.size,
      already_unsubscribed: emails.filter((email) =>
        unsubscribedEmails.has(email)
      ).length,
      already_sent: emails.filter((email) =>
        alreadySentEmails.has(email)
      ).length,
      total_eligible: recipients.length,
      recipients,
      emails_sent: 0,
      message: "Simulação concluída. Nenhum e-mail foi enviado.",
    });
  } catch (error) {
    console.error("Erro inesperado:", error);

    return jsonResponse({
      success: false,
      error: "Erro interno ao simular a campanha.",
    }, 500);
  }
});
