
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const REDIRECT_URI =
  "https://vyltonkcgogfdvukklzb.supabase.co/functions/v1/melhor-envio-callback";

Deno.serve(async (req) => {
  if (req.method !== "GET") {
    return new Response("Método não permitido", { status: 405 });
  }

  try {
    const clientId = Deno.env.get("MELHOR_ENVIO_CLIENT_ID");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!clientId || !supabaseUrl || !serviceRoleKey) {
      return new Response(
        "Configurações do servidor incompletas.",
        { status: 500 },
      );
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    // Gera um state aleatório para proteger o fluxo OAuth.
    const state = crypto.randomUUID();

    // Salva o state com validade de 10 minutos.
    const expiresAt = new Date(
      Date.now() + 10 * 60 * 1000,
    ).toISOString();

    const { error } = await supabase
      .from("melhor_envio_oauth_states")
      .insert({
        state,
        expires_at: expiresAt,
      });

    if (error) {
      console.error("Erro ao salvar state:", error.message);

      return new Response(
        "Não foi possível iniciar a autorização.",
        { status: 500 },
      );
    }

    // Monta a URL oficial de autorização do Sandbox.
    const authorizationUrl = new URL(
      "https://sandbox.melhorenvio.com.br/oauth/authorize",
    );

    authorizationUrl.searchParams.set("client_id", clientId);
    authorizationUrl.searchParams.set("redirect_uri", REDIRECT_URI);
    authorizationUrl.searchParams.set("response_type", "code");
    authorizationUrl.searchParams.set("state", state);
    authorizationUrl.searchParams.set("scope", "shipping-calculate");

    // Redireciona para o Melhor Envio.
    return Response.redirect(authorizationUrl.toString(), 302);

  } catch (error) {
    console.error("Erro na autorização:", error);

    return new Response(
      "Erro interno ao iniciar autorização.",
      { status: 500 },
    );
  }
});
