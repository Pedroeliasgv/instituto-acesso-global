
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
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

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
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
    const resendKey = Deno.env.get("RESEND_API_KEY");

    if (!supabaseUrl || !serviceRoleKey || !resendKey) {
      return jsonResponse({
        error: "Configuração interna incompleta.",
      }, 500);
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

    const token = authorization.slice(7).trim();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);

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

    const testEmail = "pedroeliasvale@gmail.com";
    const testCode = "TESTE123456BR";

    const trackingUrl =
      "https://www.institutoacessoglobal.com.br/rastrear";

    const html = `
      <!DOCTYPE html>
      <html lang="pt-BR">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Teste de e-mail - Instituto Acesso Global</title>
      </head>
      <body style="margin:0;padding:0;background:#f4f4f4;font-family:Arial,Helvetica,sans-serif;color:#222;">
        <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px;">
          <tr>
            <td align="center">
              <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:12px;overflow:hidden;">
                <tr>
                  <td style="padding:36px 32px 24px;text-align:center;">
                    <h1 style="margin:0;font-size:24px;font-weight:600;color:#171717;">
                      Instituto Acesso Global
                    </h1>
                    <p style="margin:8px 0 0;font-size:12px;letter-spacing:2px;color:#888;">
                      INTIMUS
                    </p>
                  </td>
                </tr>
                <tr>
                  <td style="padding:12px 32px 36px;">
                    <div style="margin-bottom:22px;padding:12px;background:#fff4d6;border:1px solid #f0d58a;border-radius:6px;text-align:center;">
                      <strong style="font-size:12px;color:#795800;letter-spacing:1px;">
                        E-MAIL DE TESTE — NÃO É UMA POSTAGEM REAL
                      </strong>
                    </div>

                    <h2 style="margin:0 0 18px;font-size:22px;color:#171717;">
                      Seu pedido foi postado!
                    </h2>

                    <p style="font-size:15px;line-height:1.7;color:#555;">
                      Olá, ${escapeHtml("Pedro")}!
                    </p>

                    <p style="font-size:15px;line-height:1.7;color:#555;">
                      Este é um teste do modelo de comunicação do livro
                      <strong>Intimus — 10 passos para ter mais intimidade com Deus</strong>.
                    </p>

                    <div style="margin:26px 0;padding:20px;background:#f5f5f5;border-radius:8px;">
                      <p style="margin:0 0 10px;font-size:12px;color:#777;text-transform:uppercase;letter-spacing:1px;">
                        Código de rastreamento fictício
                      </p>
                      <p style="margin:0;font-size:21px;font-weight:bold;letter-spacing:1px;color:#171717;">
                        ${testCode}
                      </p>
                    </div>

                    <table width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td align="center" style="padding:8px 0 24px;">
                          <a href="${trackingUrl}" target="_blank"
                            style="display:inline-block;padding:15px 28px;background:#171717;color:#fff;text-decoration:none;border-radius:6px;font-size:14px;font-weight:bold;">
                            Acompanhar meu pedido
                          </a>
                        </td>
                      </tr>
                    </table>

                    <p style="font-size:13px;line-height:1.7;color:#888;">
                      Este botão é apenas demonstrativo. O código acima não corresponde a uma encomenda real.
                    </p>

                    <p style="font-size:14px;line-height:1.7;color:#555;">
                      Obrigado pela sua confiança!
                    </p>
                  </td>
                </tr>
                <tr>
                  <td style="padding:22px 32px;background:#f8f8f8;text-align:center;">
                    <p style="margin:0;font-size:12px;color:#999;">
                      Instituto Acesso Global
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

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "Instituto Acesso Global <pedidos@institutoacessoglobal.com.br>",
        reply_to: "mpevaniovale@gmail.com",
        to: [testEmail],
        subject: "[TESTE] Comunicação de envio — Intimus",
        html,
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      console.error("Erro Resend:", result);

      return jsonResponse({
        success: false,
        error: result?.message || "Falha no envio pelo Resend.",
      }, 502);
    }

    console.log("E-mail de teste aceito pelo Resend:", result.id);

    return jsonResponse({
      success: true,
      message: "O Resend aceitou o e-mail de teste.",
      recipient: testEmail,
      resend_id: result.id,
      tracking_code: testCode,
      note: "Nenhum pedido ou registro de rastreamento foi alterado.",
    });
  } catch (error) {
    console.error("Erro inesperado:", error);

    return jsonResponse({
      success: false,
      error: "Erro interno ao enviar o teste.",
    }, 500);
  }
});
