
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const UNIT_PRICE = 6990;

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

function isValidCpf(value: string) {
  const cpf = value.replace(/\D/g, "");

  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) {
    return false;
  }

  const calculateDigit = (digits: string, factor: number) => {
    let total = 0;

    for (const digit of digits) {
      total += Number(digit) * factor--;
    }

    const remainder = (total * 10) % 11;
    return remainder === 10 ? 0 : remainder;
  };

  return (
    calculateDigit(cpf.slice(0, 9), 10) === Number(cpf[9]) &&
    calculateDigit(cpf.slice(0, 10), 11) === Number(cpf[10])
  );
}

function cleanText(value: unknown) {
  return String(value ?? "").trim();
}

function cleanMetaCookie(value: unknown): string | null {
  const cookie = cleanText(value);

  if (
    !cookie ||
    cookie.length > 500 ||
    !/^[a-zA-Z0-9._-]+$/.test(cookie)
  ) {
    return null;
  }

  return cookie;
}

function cleanUserAgent(value: string | null): string | null {
  if (!value) return null;

  const userAgent = value.trim();

  if (!userAgent || userAgent.length > 1000) {
    return null;
  }

  return userAgent;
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
      throw new Error("Configuração do Supabase não encontrada.");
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

    const body = await req.json();

    const {
      customer_name,
      customer_email,
      customer_phone,
      customer_cpf,
      zip_code,
      street,
      number,
      complement,
      neighborhood,
      city,
      state,
      quantity,
      marketing_consent,
      meta_tracking_consent,
      meta_fbp,
      meta_fbc,
    } = body;

    const requiredFields = [
      customer_name,
      customer_email,
      customer_phone,
      customer_cpf,
      zip_code,
      street,
      number,
      neighborhood,
      city,
      state,
    ];

    if (
      requiredFields.some(
        (field) =>
          field === undefined ||
          field === null ||
          String(field).trim() === "",
      )
    ) {
      return jsonResponse(
        { error: "Preencha todos os campos obrigatórios." },
        400,
      );
    }

    const name = cleanText(customer_name);
    const email = cleanText(customer_email).toLowerCase();
    const phone = cleanText(customer_phone);
    const cpf = cleanText(customer_cpf).replace(/\D/g, "");
    const cleanCep = cleanText(zip_code).replace(/\D/g, "");

    if (name.length < 3 || name.length > 150) {
      return jsonResponse({ error: "Nome inválido." }, 400);
    }

    if (
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return jsonResponse({ error: "E-mail inválido." }, 400);
    }

    const phoneDigits = phone.replace(/\D/g, "");

    if (phoneDigits.length < 10 || phoneDigits.length > 13) {
      return jsonResponse({ error: "Telefone inválido." }, 400);
    }

    if (!isValidCpf(cpf)) {
      return jsonResponse({ error: "CPF inválido." }, 400);
    }

    if (!/^\d{8}$/.test(cleanCep)) {
      return jsonResponse({ error: "CEP inválido." }, 400);
    }

    const bookQuantity = Number(quantity);

    if (
      !Number.isInteger(bookQuantity) ||
      bookQuantity < 1 ||
      bookQuantity > 10
    ) {
      return jsonResponse({ error: "Quantidade inválida." }, 400);
    }

    const cleanState = cleanText(state).toUpperCase();

    if (!/^[A-Z]{2}$/.test(cleanState)) {
      return jsonResponse({ error: "Estado inválido." }, 400);
    }

    // Consentimentos independentes:
    // marketing_consent: comunicações de marketing.
    // meta_tracking_consent: mensuração/publicidade da Meta.
    const marketingConsent = marketing_consent === true;
    const metaTrackingConsent = meta_tracking_consent === true;

    // Só armazenamos identificadores da Meta quando existe consentimento.
    const metaFbp = metaTrackingConsent
      ? cleanMetaCookie(meta_fbp)
      : null;

    const metaFbc = metaTrackingConsent
      ? cleanMetaCookie(meta_fbc)
      : null;

    // Capturado diretamente do cabeçalho HTTP, não do body do navegador.
    // Só armazenamos quando há consentimento para mensuração da Meta.
    const metaUserAgent = metaTrackingConsent
      ? cleanUserAgent(req.headers.get("user-agent"))
      : null;

    const consentTimestamp = metaTrackingConsent
      ? new Date().toISOString()
      : null;

    const order = {
      public_token: crypto.randomUUID(),

      customer_name: name,
      customer_email: email,
      customer_phone: phone,
      customer_cpf: cpf,

      zip_code: cleanCep,
      street: cleanText(street),
      number: cleanText(number),
      complement: cleanText(complement) || null,
      neighborhood: cleanText(neighborhood),
      city: cleanText(city),
      state: cleanState,

      quantity: bookQuantity,
      unit_price: UNIT_PRICE,

      marketing_consent: marketingConsent,
      marketing_consent_at: marketingConsent
        ? new Date().toISOString()
        : null,

      meta_tracking_consent: metaTrackingConsent,
      meta_tracking_consent_at: consentTimestamp,
      meta_fbp: metaFbp,
      meta_fbc: metaFbc,
      meta_user_agent: metaUserAgent,

      payment_status: "pending",
    };

    // O banco aplica o frete fixo de R$ 35,00.
    // Também valida o limite acumulado de 3 livros por CPF.
    const { data: createdOrder, error: orderError } =
      await supabase.rpc("create_order_fixed_shipping", {
        p_order: order,
      });

    if (orderError) {
      console.error("Erro ao criar pedido:", orderError);

      if (orderError.message?.includes("CPF_BOOK_LIMIT_REACHED")) {
        return jsonResponse(
          {
            error:
              "Este CPF já atingiu o limite de 3 livros. Não é possível adicionar mais unidades.",
          },
          400,
        );
      }

      if (orderError.message?.includes("INVALID_QUANTITY")) {
        return jsonResponse(
          { error: "Quantidade de livros inválida." },
          400,
        );
      }

      return jsonResponse(
        { error: "Não foi possível registrar o pedido." },
        500,
      );
    }

    if (
      !createdOrder?.id ||
      !createdOrder?.public_token ||
      !Number.isSafeInteger(Number(createdOrder?.total))
    ) {
      console.error("Resposta inesperada ao criar pedido:", createdOrder);

      return jsonResponse(
        { error: "Não foi possível confirmar o registro do pedido." },
        500,
      );
    }

    return jsonResponse({
      success: true,
      message: "Pedido registrado com sucesso.",
      order: {
        id: createdOrder.id,
        public_token: createdOrder.public_token,
        total: createdOrder.total,
      },
    });
  } catch (error) {
    console.error("Erro na função create-order:", error);

    return jsonResponse(
      { error: "Erro interno ao registrar o pedido." },
      500,
    );
  }
});
