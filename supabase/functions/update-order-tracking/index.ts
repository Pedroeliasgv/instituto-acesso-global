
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

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// MODELO APROVADO DO E-MAIL INTIMUS
function buildShippingEmail(
  customerName: string,
  trackingUrl: string,
) {
  const safeName = escapeHtml(customerName || "cliente");
  const safeUrl = escapeHtml(trackingUrl);

  return `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Seu pedido Intimus já pode ser acompanhado!</title>
</head>

<body style="margin:0;padding:0;background-color:#f3f3f3;font-family:Arial,Helvetica,sans-serif;color:#222222;">

  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f3f3f3;padding:40px 16px;">
    <tr>
      <td align="center">

        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:#ffffff;border-radius:12px;overflow:hidden;">

          <tr>
            <td style="padding:36px 36px 12px;text-align:center;">
              <p style="margin:0;font-size:11px;letter-spacing:3px;font-weight:bold;color:#777777;text-transform:uppercase;">
                Instituto Acesso Global
              </p>
            </td>
          </tr>

          <tr>
            <td style="padding:20px 36px 36px;font-size:15px;line-height:1.8;color:#333333;">

              <p style="margin:0 0 20px;">
                Olá, ${safeName}!
              </p>

              <p style="margin:0 0 20px;">
                Temos uma ótima notícia: seu pedido do livro
                <strong>Intimus — Dez passos para ter mais intimidade com Deus</strong>
                já foi enviado!
              </p>

              <p style="margin:0 0 28px;">
                Agora você pode acompanhar o andamento da entrega diretamente pelo nosso site.
              </p>

              <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:0 auto 28px;">
                <tr>
                  <td align="center" bgcolor="#171717" style="border-radius:8px;">
                    <a
                      href="${safeUrl}"
                      target="_blank"
                      style="display:inline-block;padding:16px 26px;border-radius:8px;background-color:#171717;color:#ffffff;text-decoration:none;font-size:13px;font-weight:bold;letter-spacing:0.5px;"
                    >
                      ACOMPANHAR MEU PEDIDO
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin:0 0 20px;color:#666666;font-size:13px;">
                Tenha em mãos os dados utilizados na compra para consultar o status da entrega.
              </p>

              <p style="margin:0 0 20px;">
                Agradecemos pela confiança e por escolher o Instituto Acesso Global!
              </p>

              <p style="margin:0 0 24px;">
                Que Deus abençoe sua jornada.
              </p>

              <p style="margin:0;font-weight:bold;color:#222222;">
                Instituto Acesso Global
              </p>

            </td>
          </tr>

          <tr>
            <td style="padding:18px 30px;background-color:#171717;text-align:center;">
              <p style="margin:0;font-size:11px;color:#aaaaaa;">
                Instituto Acesso Global · Intimus
              </p>
            </td>
          </tr>

        </table>

      </td>
    </tr>
  </table>

</body>
</html>
`;
}

function buildShippingEmailText(customerName: string) {
  return `
Olá, ${customerName || "cliente"}!

Temos uma ótima notícia: seu pedido do livro Intimus — Dez passos para ter mais intimidade com Deus já foi enviado!

Agora você pode acompanhar o andamento da entrega diretamente pelo nosso site.

Acesse o botão "ACOMPANHAR MEU PEDIDO" no e-mail para consultar o status da entrega.

Tenha em mãos os dados utilizados na compra para consultar o status da entrega.

Agradecemos pela confiança e por escolher o Instituto Acesso Global!

Que Deus abençoe sua jornada.

Instituto Acesso Global
`;
}

async function sendResendEmail({
  to,
  subject,
  html,
  text,
  orderId,
}: {
  to: string;
  subject: string;
  html: string;
  text: string;
  orderId: string;
}) {
  const apiKey = Deno.env.get("RESEND_API_KEY");

  if (!apiKey) {
    throw new Error("RESEND_API_KEY não configurada.");
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": `shipping-${orderId}`,
    },
    body: JSON.stringify({
      from: "Instituto Acesso Global <pedidos@institutoacessoglobal.com.br>",
      reply_to: "mpevaniovale@gmail.com",
      to: [to],
      subject,
      html,
      text,
    }),
  });

  const result = await response.json();

  if (!response.ok) {
    console.error("Erro retornado pelo Resend:", result);

    throw new Error(
      result?.message || "Não foi possível enviar o e-mail pelo Resend.",
    );
  }

  return result;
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

    // AUTENTICAÇÃO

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

    // AUTORIZAÇÃO ADMINISTRATIVA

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

    // VALIDAÇÃO DOS DADOS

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

    // CONSULTA DO PEDIDO

    const { data: order, error: orderError } = await supabase
      .from("orders")
      .select(`
        id,
        payment_status,
        tracking_code,
        tracking_url,
        shipped_at,
        delivered_at,
        customer_name,
        customer_email,
        public_token,
        shipping_email_eligible,
        shipping_email_sent_at,
        shipping_email_sending_at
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

    // ATUALIZAÇÃO DO ENVIO

    const firstPosting =
      status === "posted" && !order.shipped_at;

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

    if (firstPosting) {
      updateData.shipped_at = eventDate.toISOString();
      updateData.shipping_email_eligible = true;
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

    // REGISTRO DO HISTÓRICO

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

    // NOTIFICAÇÃO AUTOMÁTICA DE POSTAGEM PELO RESEND

    let emailStatus:
      | "sent"
      | "already_sent"
      | "in_progress"
      | "not_applicable"
      | "failed"
      | "sent_unconfirmed" = "not_applicable";

    const shouldSendEmail =
      status === "posted" &&
      (order.shipping_email_eligible === true || firstPosting) &&
      !order.shipping_email_sent_at;

    if (shouldSendEmail) {
      const customerEmail = cleanText(order.customer_email);
      const customerName = cleanText(order.customer_name);
      const publicToken = cleanText(order.public_token);
      const finalTrackingCode = trackingCode || order.tracking_code;

      if (!customerEmail || !publicToken || !finalTrackingCode) {
        console.error(
          "Dados insuficientes para notificação de postagem:",
          {
            orderId,
            hasEmail: !!customerEmail,
            hasToken: !!publicToken,
            hasTrackingCode: !!finalTrackingCode,
          },
        );

        emailStatus = "failed";
      } else {
        // RESERVA DO ENVIO. TENTATIVAS ABANDONADAS PODEM SER
        // RECUPERADAS APÓS 15 MINUTOS.

        const claimedAt = new Date().toISOString();

        const staleLimit = new Date(
          Date.now() - 15 * 60 * 1000,
        ).toISOString();

        const { data: claim, error: claimError } = await supabase
          .from("orders")
          .update({
            shipping_email_eligible: true,
            shipping_email_sending_at: claimedAt,
          })
          .eq("id", orderId)
          .eq("shipping_email_eligible", true)
          .is("shipping_email_sent_at", null)
          .or(
            `shipping_email_sending_at.is.null,shipping_email_sending_at.lt.${staleLimit}`,
          )
          .select("id")
          .maybeSingle();

        if (claimError) {
          console.error("Erro ao reservar envio do e-mail:", claimError);
          emailStatus = "failed";
        } else if (!claim) {
          emailStatus = order.shipping_email_sent_at
            ? "already_sent"
            : "in_progress";
        } else {
          const trackingPageUrl =
            "https://www.institutoacessoglobal.com.br/acompanhe-pedido" +
            `?token=${encodeURIComponent(publicToken)}`;

          try {
            await sendResendEmail({
              to: customerEmail,
              subject: "Seu pedido Intimus já pode ser acompanhado!",
              html: buildShippingEmail(
                customerName,
                trackingPageUrl,
              ),
              text: buildShippingEmailText(customerName),
              orderId,
            });

            // REGISTRA COMO ENVIADO APENAS APÓS ACEITE DO RESEND.

            const { data: sentUpdate, error: sentUpdateError } =
              await supabase
                .from("orders")
                .update({
                  shipping_email_sent_at: new Date().toISOString(),
                  shipping_email_sending_at: null,
                })
                .eq("id", orderId)
                .eq("shipping_email_sending_at", claimedAt)
                .select("id")
                .maybeSingle();

            if (sentUpdateError || !sentUpdate) {
              console.error(
                "Resend aceitou o e-mail, mas não foi possível confirmar o registro no banco:",
                sentUpdateError,
              );

              emailStatus = "sent_unconfirmed";
            } else {
              emailStatus = "sent";
            }

            console.log(
              "Resultado do envio pelo Resend:",
              orderId,
              emailStatus,
            );
          } catch (emailError) {
            console.error(
              "Falha no e-mail de postagem:",
              orderId,
              emailError,
            );

            // LIBERA A RESERVA PARA PERMITIR NOVA TENTATIVA.

            const { error: releaseError } = await supabase
              .from("orders")
              .update({
                shipping_email_sending_at: null,
              })
              .eq("id", orderId)
              .eq("shipping_email_sending_at", claimedAt);

            if (releaseError) {
              console.error(
                "Não foi possível liberar a reserva do e-mail:",
                releaseError,
              );
            }

            emailStatus = "failed";
          }
        }
      }
    } else if (
      status === "posted" &&
      order.shipping_email_sent_at
    ) {
      emailStatus = "already_sent";
    }

    return jsonResponse({
      success: true,
      message: "Rastreamento atualizado com sucesso.",
      event,
      email: {
        status: emailStatus,
      },
    });
  } catch (error) {
    console.error("Erro inesperado:", error);

    return jsonResponse(
      { error: "Não foi possível atualizar o rastreamento." },
      500,
    );
  }
});
