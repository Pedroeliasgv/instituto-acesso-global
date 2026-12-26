
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

function page(title: string, content: string, status = 200) {
  return new Response(
    `<!DOCTYPE html>
    <html lang="pt-BR">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <title>${title}</title>
      <style>
        body {
          font-family: Arial, sans-serif;
          background: #f5f5f5;
          color: #222;
          padding: 40px 16px;
          margin: 0;
        }
        main {
          max-width: 460px;
          margin: 40px auto;
          padding: 32px;
          background: white;
          border-radius: 12px;
          text-align: center;
          box-shadow: 0 4px 20px rgba(0,0,0,.05);
        }
        button {
          background: #171717;
          color: white;
          border: 0;
          border-radius: 8px;
          padding: 14px 24px;
          font-size: 15px;
          cursor: pointer;
          width: 100%;
        }
        p { line-height: 1.6; color: #555; }
        .brand { margin-top: 28px; font-size: 13px; color: #888; }
      </style>
    </head>
    <body>
      <main>
        ${content}
        <div class="brand">Instituto Acesso Global</div>
      </main>
    </body>
    </html>`,
    {
      status,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      },
    },
  );
}

function validToken(token: string | null): token is string {
  return !!token && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token);
}

Deno.serve(async (req) => {
  const url = new URL(req.url);

  if (req.method === "GET") {
    const token = url.searchParams.get("token");

    if (!validToken(token)) {
      return page(
        "Link inválido",
        "<h2>Link inválido</h2><p>Não foi possível validar este link de descadastro.</p>",
        400,
      );
    }

    const { data, error } = await supabase
      .from("marketing_unsubscribe_tokens")
      .select("customer_email")
      .eq("token", token)
      .maybeSingle();

    if (error) {
      console.error("Erro ao validar token:", error);
      return page("Erro", "<h2>Não foi possível validar o link.</h2>", 500);
    }

    if (!data) {
      return page(
        "Link não encontrado",
        "<h2>Link não encontrado</h2><p>Este link pode estar inválido.</p>",
        404,
      );
    }

    return page(
      "Confirmar descadastro",
      `<h2>Deseja cancelar o recebimento de campanhas?</h2>
       <p>Se confirmar, o endereço de e-mail será removido da lista de comunicações promocionais do Instituto Acesso Global.</p>
       <form method="POST" action="https://vyltonkcgogfdvukklzb.supabase.co/functions/v1/unsubscribe-marketing">
         <input type="hidden" name="token" value="${token}">
         <button type="submit">Confirmar descadastro</button>
       </form>`,
    );
  }

  if (req.method === "POST") {
    let form: FormData;

    try {
      form = await req.formData();
    } catch {
      return page("Solicitação inválida", "<h2>Solicitação inválida.</h2>", 400);
    }

    const token = form.get("token");

    if (typeof token !== "string" || !validToken(token)) {
      return page("Link inválido", "<h2>Link inválido.</h2>", 400);
    }

    const { data, error } = await supabase
      .from("marketing_unsubscribe_tokens")
      .select("customer_email")
      .eq("token", token)
      .maybeSingle();

    if (error) {
      console.error("Erro ao consultar token:", error);
      return page("Erro", "<h2>Não foi possível concluir o descadastro.</h2>", 500);
    }

    if (!data) {
      return page("Link não encontrado", "<h2>Este link não é válido.</h2>", 404);
    }

    const email = data.customer_email.trim().toLowerCase();

    const { error: unsubscribeError } = await supabase
      .from("marketing_unsubscribes")
      .upsert(
        { customer_email: email },
        { onConflict: "customer_email", ignoreDuplicates: true },
      );

    if (unsubscribeError) {
      console.error("Erro ao registrar descadastro:", unsubscribeError);
      return page("Erro", "<h2>Não foi possível concluir. Tente novamente.</h2>", 500);
    }

    return page(
      "Descadastro confirmado",
      "<h2>Descadastro confirmado!</h2><p>Seu e-mail foi removido da lista de comunicações promocionais do Instituto Acesso Global.</p>",
    );
  }

  return page("Método não permitido", "<h2>Método não permitido.</h2>", 405);
});
