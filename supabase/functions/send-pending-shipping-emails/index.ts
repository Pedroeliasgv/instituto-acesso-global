
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const resendApiKey = Deno.env.get("RESEND_API_KEY")!;

const supabase = createClient(supabaseUrl, serviceRoleKey);

const FROM = "Instituto Acesso Global <pedidos@institutoacessoglobal.com.br>";
const REPLY_TO = "mpevaniovale@gmail.com";
const SUBJECT = "Seu pedido Intimus já pode ser acompanhado!";
const SITE_URL = "https://www.institutoacessoglobal.com.br";

type Order = {
  id: string;
  customer_name: string;
  customer_email: string;
  public_token: string;
};

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function buildEmail(order: Order) {
  const name = escapeHtml(order.customer_name || "cliente");
  const trackingUrl =
    `${SITE_URL}/acompanhe-pedido?token=${encodeURIComponent(order.public_token)}`;

  const html = `
  <!DOCTYPE html>
  <html lang="pt-BR">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${SUBJECT}</title>
  </head>
  <body style="margin:0;padding:32px 16px;background:#f3f4f6;font-family:Arial,Helvetica,sans-serif;color:#252525;">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:12px;padding:40px 32px;">
      <p style="font-size:16px;line-height:1.6;margin:0 0 24px;">Olá, ${name}!</p>

      <p style="font-size:16px;line-height:1.7;margin:0 0 18px;">
        Temos uma ótima notícia: seu pedido do livro
        <strong>Intimus — Dez passos para ter mais intimidade com Deus</strong>
        já foi enviado!
      </p>

      <p style="font-size:16px;line-height:1.7;margin:0 0 28px;">
        Agora você pode acompanhar o andamento da entrega diretamente pelo nosso site.
      </p>

      <div style="text-align:center;margin:32px 0;">
        <a href="${trackingUrl}"
          style="display:inline-block;background:#171717;color:#ffffff;text-decoration:none;padding:16px 28px;border-radius:7px;font-size:13px;font-weight:bold;letter-spacing:0.5px;">
          ACOMPANHAR MEU PEDIDO
        </a>
      </div>

      <p style="font-size:14px;line-height:1.7;color:#555;margin:0 0 24px;">
        Tenha em mãos os dados utilizados na compra para consultar o status da entrega.
      </p>

      <p style="font-size:14px;line-height:1.7;color:#555;margin:0 0 18px;">
        Agradecemos pela confiança e por escolher o Instituto Acesso Global!
      </p>

      <p style="font-size:14px;line-height:1.7;color:#555;margin:0 0 28px;">
        Que Deus abençoe sua jornada.
      </p>

      <p style="font-size:14px;font-weight:bold;margin:0;">
        Instituto Acesso Global
      </p>
    </div>
  </body>
  </html>`;

  const text = `Olá, ${order.customer_name || "cliente"}!

Temos uma ótima notícia: seu pedido do livro Intimus — Dez passos para ter mais intimidade com Deus já foi enviado!

Agora você pode acompanhar o andamento da entrega diretamente pelo nosso site.

Acompanhar meu pedido: ${trackingUrl}

Tenha em mãos os dados utilizados na compra para consultar o status da entrega.

Agradecemos pela confiança e por escolher o Instituto Acesso Global!

Que Deus abençoe sua jornada.

Instituto Acesso Global`;

  return { html, text };
}

async function sendEmail(order: Order) {
  const { html, text } = buildEmail(order);

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${resendApiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": `shipping-retro-${order.id}`,
    },
    body: JSON.stringify({
      from: FROM,
      reply_to: REPLY_TO,
      to: [order.customer_email],
      subject: SUBJECT,
      html,
      text,
    }),
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result?.message || result?.name || "Falha ao enviar pelo Resend",
    );
  }

  return result;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const json = (data: unknown, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
      },
    });

  try {
    if (req.method !== "POST") {
      return json({ error: "Método não permitido." }, 405);
    }

    const authorization = req.headers.get("Authorization");

    if (!authorization?.startsWith("Bearer ")) {
      return json({ error: "Não autorizado." }, 401);
    }

    const token = authorization.replace("Bearer ", "");

    const { data: authData, error: authError } =
      await supabase.auth.getUser(token);

    if (authError || !authData.user) {
      return json({ error: "Sessão inválida." }, 401);
    }

    const { data: admin, error: adminError } = await supabase
      .from("admin_users")
      .select("user_id")
      .eq("user_id", authData.user.id)
      .maybeSingle();

    if (adminError || !admin) {
      return json({ error: "Acesso restrito a administradores." }, 403);
    }

    const body = await req.json();
    const action = body?.action;

    if (!["preview", "send"].includes(action)) {
      return json({ error: "Ação inválida." }, 400);
    }

    if (action === "send" && body?.confirmation !== "ENVIAR") {
      return json({
        error: 'Para confirmar o envio, informe confirmation: "ENVIAR".',
      }, 400);
    }

    const { data: orders, error: ordersError } = await supabase
      .from("orders")
      .select(
        "id, customer_name, customer_email, public_token",
      )
      .eq("payment_status", "paid")
      .eq("shipping_status", "shipped")
      .eq("shipping_email_eligible", true)
      .is("shipping_email_sent_at", null)
      .is("shipping_email_sending_at", null)
      .not("public_token", "is", null)
      .not("customer_email", "is", null)
      .order("shipped_at", { ascending: true })
      .limit(50);

    if (ordersError) {
      throw ordersError;
    }

    const eligibleOrders = (orders || []).filter((order) =>
      order.customer_email?.trim() && order.public_token?.trim()
    ) as Order[];

    if (action === "preview") {
      return json({
        success: true,
        action: "preview",
        total: eligibleOrders.length,
        recipients: eligibleOrders.map((order) => ({
          id: order.id,
          name: order.customer_name,
          email: order.customer_email,
        })),
        message: "Prévia concluída. Nenhum e-mail foi enviado.",
      });
    }

    const results = [];

    for (const order of eligibleOrders) {
      // Reserva o pedido antes do envio para impedir processamento simultâneo.
      const { data: reserved, error: reserveError } = await supabase
        .from("orders")
        .update({
          shipping_email_sending_at: new Date().toISOString(),
        })
        .eq("id", order.id)
        .eq("payment_status", "paid")
        .eq("shipping_status", "shipped")
        .eq("shipping_email_eligible", true)
        .is("shipping_email_sent_at", null)
        .is("shipping_email_sending_at", null)
        .select("id")
        .maybeSingle();

      if (reserveError) {
        results.push({
          id: order.id,
          success: false,
          error: "Falha ao reservar pedido.",
        });
        continue;
      }

      if (!reserved) {
        results.push({
          id: order.id,
          success: false,
          skipped: true,
          error: "Pedido já processado ou reservado.",
        });
        continue;
      }

      try {
        const resendResult = await sendEmail(order);

        const { error: updateError } = await supabase
          .from("orders")
          .update({
            shipping_email_sent_at: new Date().toISOString(),
            shipping_email_sending_at: null,
          })
          .eq("id", order.id);

        if (updateError) {
          throw new Error(
            `E-mail enviado, mas falhou o registro no banco: ${updateError.message}`,
          );
        }

        results.push({
          id: order.id,
          success: true,
          resend_id: resendResult.id,
        });
      } catch (error) {
        await supabase
          .from("orders")
          .update({ shipping_email_sending_at: null })
          .eq("id", order.id)
          .is("shipping_email_sent_at", null);

        results.push({
          id: order.id,
          success: false,
          error: error instanceof Error ? error.message : "Erro desconhecido.",
        });
      }
    }

    const sent = results.filter((result) => result.success).length;
    const failed = results.filter(
      (result) => !result.success && !result.skipped,
    ).length;
    const skipped = results.filter((result) => result.skipped).length;

    return json({
      success: failed === 0,
      action: "send",
      total: results.length,
      sent,
      failed,
      skipped,
      results,
    });
  } catch (error) {
    console.error("send-pending-shipping-emails:", error);

    return json({
      error: error instanceof Error ? error.message : "Erro interno.",
    }, 500);
  }
});
