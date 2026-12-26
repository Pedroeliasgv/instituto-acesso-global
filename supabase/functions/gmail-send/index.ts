import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function base64Url(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function cleanHeader(value: string): string {
  return value.replace(/[\r\n]/g, "").trim();
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Método não permitido." }, 405);

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const clientId = Deno.env.get("GOOGLE_CLIENT_ID");
    const clientSecret = Deno.env.get("GOOGLE_CLIENT_SECRET");
    const refreshToken = Deno.env.get("GMAIL_REFRESH_TOKEN");

    if (!supabaseUrl || !serviceRoleKey || !clientId || !clientSecret || !refreshToken) {
      console.error("Configuração obrigatória ausente.");
      return jsonResponse({ error: "Configuração interna inválida." }, 500);
    }

    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) {
      return jsonResponse({ error: "Não autorizado." }, 401);
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: { user }, error: authError } = await supabase.auth.getUser(
      authorization.slice(7).trim(),
    );

    if (authError || !user) return jsonResponse({ error: "Sessão inválida." }, 401);

    const { data: admin, error: adminError } = await supabase
      .from("admin_users")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (adminError) {
      console.error("Erro ao validar administrador:", adminError);
      return jsonResponse({ error: "Erro ao validar permissões." }, 500);
    }

    if (!admin) return jsonResponse({ error: "Acesso negado." }, 403);

    const body = await req.json();
    const to = cleanHeader(String(body?.to ?? ""));
    const subject = cleanHeader(String(body?.subject ?? ""));
    const html = String(body?.html ?? "");

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to) || !subject || subject.length > 200 || !html || html.length > 100_000) {
      return jsonResponse({ error: "Dados do e-mail inválidos." }, 400);
    }

    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: "refresh_token",
      }),
    });

    const tokenData = await tokenResponse.json();

    if (!tokenResponse.ok || !tokenData.access_token) {
      console.error("Falha ao renovar token Google:", tokenData.error);
      return jsonResponse({ error: "Falha na autenticação com o Gmail." }, 502);
    }

    const message = [
      "From: Instituto Acesso Global <mpevaniovale@gmail.com>",
      `To: ${to}`,
      `Subject: ${subject}`,
      "MIME-Version: 1.0",
      'Content-Type: text/html; charset="UTF-8"',
      "Content-Transfer-Encoding: 8bit",
      "",
      html,
    ].join("\r\n");

    const gmailResponse = await fetch(
      "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ raw: base64Url(message) }),
      },
    );

    const gmailData = await gmailResponse.json();

    if (!gmailResponse.ok) {
      console.error("Falha no envio pelo Gmail:", gmailData.error?.message);
      return jsonResponse({ error: "O Gmail não conseguiu enviar o e-mail." }, 502);
    }

    return jsonResponse({
      success: true,
      message: "E-mail enviado com sucesso.",
      message_id: gmailData.id,
    });
  } catch (error) {
    console.error("Erro na função gmail-send:", error);
    return jsonResponse({ error: "Erro interno ao enviar e-mail." }, 500);
  }
});
