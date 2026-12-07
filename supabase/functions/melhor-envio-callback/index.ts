
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const REDIRECT_URI =
  "https://vyltonkcgogfdvukklzb.supabase.co/functions/v1/melhor-envio-callback";

Deno.serve(async (req) => {
  if (req.method !== "GET") {
    return new Response("Método não permitido", { status: 405 });
  }

  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");

  if (oauthError) {
    return new Response(`Autorização não concluída: ${oauthError}`, {
      status: 400,
    });
  }

  if (!code || !state) {
    return new Response("Código ou state não informado.", {
      status: 400,
    });
  }

  const secretKeys = Deno.env.get("SUPABASE_SECRET_KEYS");
  const serviceRoleKey = secretKeys
    ? JSON.parse(secretKeys).default
    : Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  const supabaseUrl = Deno.env.get("SUPABASE_URL");

  if (!serviceRoleKey || !supabaseUrl) {
    return new Response("Configuração do servidor incompleta.", {
      status: 500,
    });
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  const { data: savedState, error: stateError } = await supabase
    .from("melhor_envio_oauth_states")
    .select("state, expires_at, environment")
    .eq("state", state)
    .maybeSingle();

  if (stateError || !savedState) {
    return new Response("Autorização inválida ou expirada.", {
      status: 403,
    });
  }

  if (new Date(savedState.expires_at).getTime() < Date.now()) {
    await supabase
      .from("melhor_envio_oauth_states")
      .delete()
      .eq("state", state);

    return new Response("A autorização expirou. Tente novamente.", {
      status: 403,
    });
  }

  const environment =
    savedState.environment === "production" ? "production" : "sandbox";

  const isProduction = environment === "production";

  const clientId = Deno.env.get(
    isProduction
      ? "MELHOR_ENVIO_PROD_CLIENT_ID"
      : "MELHOR_ENVIO_CLIENT_ID",
  );

  const clientSecret = Deno.env.get(
    isProduction
      ? "MELHOR_ENVIO_PROD_CLIENT_SECRET"
      : "MELHOR_ENVIO_CLIENT_SECRET",
  );

  const contactEmail = Deno.env.get(
    isProduction
      ? "MELHOR_ENVIO_PROD_CONTACT_EMAIL"
      : "MELHOR_ENVIO_CONTACT_EMAIL",
  );

  if (!clientId || !clientSecret || !contactEmail) {
    return new Response("Credenciais do Melhor Envio não configuradas.", {
      status: 500,
    });
  }

  const body = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: REDIRECT_URI,
    code,
  });

  const tokenUrl = isProduction
    ? "https://melhorenvio.com.br/oauth/token"
    : "https://sandbox.melhorenvio.com.br/oauth/token";

  const tokenResponse = await fetch(tokenUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
      "User-Agent": `Intimus Checkout (contato técnico: ${contactEmail})`,
    },
    body,
  });

  const tokenData = await tokenResponse.json();

  if (!tokenResponse.ok) {
    console.error("Erro ao obter token:", tokenResponse.status);
    return new Response("Não foi possível obter o token do Melhor Envio.", {
      status: 502,
    });
  }

  const expiresAt = new Date(
    Date.now() + (tokenData.expires_in || 2592000) * 1000,
  ).toISOString();

  const { error: saveError } = await supabase
    .from("melhor_envio_tokens")
    .upsert({
      id: isProduction ? 2 : 1,
      access_token: tokenData.access_token,
      refresh_token: tokenData.refresh_token,
      token_type: tokenData.token_type || "Bearer",
      expires_at: expiresAt,
      updated_at: new Date().toISOString(),
    });

  if (saveError) {
    console.error("Erro ao salvar tokens:", saveError.message);
    return new Response("Não foi possível salvar a autorização.", {
      status: 500,
    });
  }

  await supabase
    .from("melhor_envio_oauth_states")
    .delete()
    .eq("state", state);

  return new Response(
    `Integração com Melhor Envio (${environment}) autorizada com sucesso! Você já pode fechar esta página.`,
    {
      status: 200,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    },
  );
});
