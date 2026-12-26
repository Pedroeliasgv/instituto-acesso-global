
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const TEST_RECIPIENT = "pedroeliasvale@gmail.com";

const FROM_EMAIL =
  "Instituto Acesso Global <pedidos@institutoacessoglobal.com.br>";

const REPLY_TO = "mpevaniovale@gmail.com";

const TRACKING_URL =
  "https://www.institutoacessoglobal.com.br/rastrear";

const SUBJECT = "Seu pedido Intimus já pode ser acompanhado!";

function jsonResponse(
  body: Record<string, unknown>,
  status = 200,
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}

function emailHtml() {
  return `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${SUBJECT}</title>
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
                Olá, Pedro!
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
                      href="${TRACKING_URL}"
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

function emailText() {
  return `
Olá, Pedro!

Temos uma ótima notícia: seu pedido do livro Intimus — Dez passos para ter mais intimidade com Deus já foi enviado!

Agora você pode acompanhar o andamento da entrega diretamente pelo nosso site.

Use o botão de acompanhamento disponível no e-mail para acessar o rastreamento.

Tenha em mãos os dados utilizados na compra para consultar o status da entrega.

Agradecemos pela confiança e por escolher o Instituto Acesso Global!

Que Deus abençoe sua jornada.

Instituto Acesso Global
`;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse(
      { success: false, error: "Método não permitido." },
      405,
    );
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseAnonKey =
      Deno.env.get("SUPABASE_ANON_KEY") ??
      Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const resendApiKey = Deno.env.get("RESEND_API_KEY");

    if (
      !supabaseUrl ||
      !supabaseAnonKey ||
      !serviceRoleKey ||
      !resendApiKey
    ) {
      throw new Error(
        "Configuração incompleta. Verifique as variáveis do Supabase e do Resend.",
      );
    }

    const authorization = req.headers.get("Authorization");

    if (!authorization?.startsWith("Bearer ")) {
      return jsonResponse(
        { success: false, error: "Autenticação necessária." },
        401,
      );
    }

    const token = authorization.replace("Bearer ", "");

    const authClient = createClient(
      supabaseUrl,
      supabaseAnonKey,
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
    } = await authClient.auth.getUser(token);

    if (authError || !user) {
      return jsonResponse(
        { success: false, error: "Sessão inválida ou expirada." },
        401,
      );
    }

    const adminClient = createClient(
      supabaseUrl,
      serviceRoleKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      },
    );

    const { data: admin, error: adminError } = await adminClient
      .from("admin_users")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (adminError) {
      console.error("Erro ao verificar administrador:", adminError);

      return jsonResponse(
        { success: false, error: "Não foi possível verificar as permissões." },
        500,
      );
    }

    if (!admin) {
      return jsonResponse(
        { success: false, error: "Acesso restrito a administradores." },
        403,
      );
    }

    // DESTINATÁRIO FIXO: ESTE TESTE NUNCA ENVIA PARA CLIENTES.
    const resendResponse = await fetch(
      "https://api.resend.com/emails",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: FROM_EMAIL,
          to: [TEST_RECIPIENT],
          reply_to: REPLY_TO,
          subject: SUBJECT,
          html: emailHtml(),
          text: emailText(),
        }),
      },
    );

    const resendData = await resendResponse.json();

    if (!resendResponse.ok) {
      console.error("Erro retornado pelo Resend:", resendData);

      return jsonResponse(
        {
          success: false,
          error:
            resendData?.message ||
            resendData?.error ||
            "O Resend não conseguiu enviar o e-mail.",
        },
        502,
      );
    }

    console.log(
      `E-mail de teste Intimus enviado para ${TEST_RECIPIENT}. ID: ${resendData.id}`,
    );

    return jsonResponse({
      success: true,
      recipient: TEST_RECIPIENT,
      resend_id: resendData.id,
      message: "E-mail de teste enviado com sucesso.",
    });
  } catch (error) {
    console.error("Erro na função test-intimus-tracking-email:", error);

    return jsonResponse(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Erro interno ao enviar o e-mail.",
      },
      500,
    );
  }
});
