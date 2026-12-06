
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
      quote_token,
      marketing_consent,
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
      quote_token,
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

    if (
      phoneDigits.length < 10 ||
      phoneDigits.length > 13
    ) {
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

    const cleanQuoteToken = cleanText(quote_token);

    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        cleanQuoteToken,
      )
    ) {
      return jsonResponse(
        { error: "Cotação de frete inválida." },
        400,
      );
    }

    const consent = marketing_consent === true;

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
      marketing_consent: consent,
      marketing_consent_at: consent
        ? new Date().toISOString()
        : null,
      payment_status: "pending",
    };

    // O banco valida e consome a cotação e cria o pedido
    // na mesma transação. O preço do frete não vem do navegador.
    const { data: createdOrder, error: orderError } =
      await supabase.rpc("create_order_with_quote", {
        p_quote_token: cleanQuoteToken,
        p_order: order,
      });

    if (orderError) {
      console.error("Erro ao criar pedido:", orderError);

      const message = orderError.message || "";

      if (message.includes("COTAÇÃO_INDISPONÍVEL")) {
        return jsonResponse(
          {
            error: "Essa cotação já foi utilizada ou expirou. Calcule o frete novamente.",
          },
          409,
        );
      }

      if (message.includes("COTAÇÃO_INCOMPATÍVEL")) {
        return jsonResponse(
          {
            error: "A cotação não corresponde ao CEP ou à quantidade informada.",
          },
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
