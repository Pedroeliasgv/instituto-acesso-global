
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const CAMPAIGN_KEY = "intimus-relacionamento-dez-2026";

function response(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json; charset=utf-8",
    },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return response({ success: false, error: "Método não permitido." }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey =
      Deno.env.get("SUPABASE_ANON_KEY") ??
      Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!anonKey || !serviceRoleKey) {
      throw new Error("Configuração de ambiente do Supabase incompleta.");
    }

    const authHeader = req.headers.get("Authorization");

    if (!authHeader?.startsWith("Bearer ")) {
      return response({
        success: false,
        error: "Autenticação necessária.",
      }, 401);
    }

    const accessToken = authHeader.replace("Bearer ", "");

    const authClient = createClient(supabaseUrl, anonKey);

    const {
      data: { user },
      error: authError,
    } = await authClient.auth.getUser(accessToken);

    if (authError || !user) {
      return response({
        success: false,
        error: "Sessão inválida ou expirada.",
      }, 401);
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    // Verifica se o usuário está autorizado como administrador.
    const { data: admin, error: adminError } = await supabase
      .from("admin_users")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (adminError) {
      console.error("Erro ao verificar administrador:", adminError);
      throw new Error("Não foi possível verificar a permissão de administrador.");
    }

    if (!admin) {
      return response({
        success: false,
        error: "Acesso não autorizado.",
      }, 403);
    }

    const body = await req.json();

    if (body.action !== "preview") {
      return response({
        success: false,
        error: "Ação inválida. Esta função aceita apenas preview.",
      }, 400);
    }

    // Busca somente pedidos pagos, enviados e com consentimento.
    const { data: orders, error: ordersError } = await supabase
      .from("orders")
      .select("id, customer_name, customer_email")
      .eq("payment_status", "paid")
      .eq("shipping_status", "shipped")
      .eq("marketing_consent", true)
      .not("customer_email", "is", null);

    if (ordersError) {
      console.error("Erro ao buscar pedidos:", ordersError);
      throw new Error("Não foi possível consultar os pedidos.");
    }

    // Remove e-mails vazios e duplicados.
    const uniqueRecipients = new Map();

    for (const order of orders ?? []) {
      const email = order.customer_email?.trim().toLowerCase();

      if (!email) continue;

      if (!uniqueRecipients.has(email)) {
        uniqueRecipients.set(email, {
          name: order.customer_name,
          email,
          order_id: order.id,
        });
      }
    }

    const emails = Array.from(uniqueRecipients.keys());

    if (emails.length === 0) {
      return response({
        success: true,
        campaign_key: CAMPAIGN_KEY,
        recipients: [],
        total: 0,
        emails_sent: 0,
        message: "Nenhum cliente elegível encontrado.",
      });
    }

    // Consulta os descadastrados.
    const { data: unsubscribes, error: unsubscribeError } = await supabase
      .from("marketing_unsubscribes")
      .select("customer_email");

    if (unsubscribeError) {
      console.error("Erro ao consultar descadastros:", unsubscribeError);
      throw new Error("Não foi possível verificar os descadastros.");
    }

    const unsubscribedEmails = new Set(
      (unsubscribes ?? []).map((item) =>
        item.customer_email.trim().toLowerCase()
      ),
    );

    // Consulta os clientes que já receberam esta campanha.
    const { data: previousSends, error: sendsError } = await supabase
      .from("marketing_campaign_sends")
      .select("customer_email")
      .eq("campaign_key", CAMPAIGN_KEY);

    if (sendsError) {
      console.error("Erro ao consultar histórico:", sendsError);
      throw new Error("Não foi possível consultar o histórico de campanhas.");
    }

    const alreadySentEmails = new Set(
      (previousSends ?? []).map((item) =>
        item.customer_email.trim().toLowerCase()
      ),
    );

    // Filtra descadastrados e destinatários que já receberam a campanha.
    const recipients = Array.from(uniqueRecipients.values()).filter(
      (recipient) =>
        !unsubscribedEmails.has(recipient.email) &&
        !alreadySentEmails.has(recipient.email),
    );

    return response({
      success: true,
      campaign_key: CAMPAIGN_KEY,
      total: recipients.length,
      recipients,
      emails_sent: 0,
      message: "Simulação concluída. Nenhum e-mail foi enviado.",
    });
  } catch (error) {
    console.error("Erro na campanha:", error);

    return response({
      success: false,
      error: error instanceof Error
        ? error.message
        : "Erro interno na simulação.",
    }, 500);
  }
});
