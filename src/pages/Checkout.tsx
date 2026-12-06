
import { useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import intimusCover from "@/assets/intimus.jpeg";
import {
  PRODUCT_UNIT_PRICE_CENTS,
  validateCheckoutDetails,
} from "@/lib/order-domain";
import {
  Minus,
  Plus,
  Truck,
  Copy,
  Check,
  ArrowLeft,
  ArrowUpRight,
  MessageCircle,
} from "lucide-react";

const UNIT_PRICE = PRODUCT_UNIT_PRICE_CENTS / 100;

type PaymentMethod = "PIX" | "CREDIT_CARD";

type ShippingQuote = {
  quote_token: string;
  id: number;
  name: string;
  company: string;
  label?: string;
  price: number;
  delivery_time: number;
};

type Address = {
  street: string;
  neighborhood: string;
  city: string;
  state: string;
};

async function invokeStoreFunction<T>(
  name: string,
  body: Record<string, unknown>,
): Promise<T> {
  const { data, error } = await supabase.functions.invoke<T>(name, {
    body,
  });

  if (error) {
    let message = error.message;
    const context = (error as { context?: unknown }).context;

    if (context instanceof Response) {
      try {
        const payload = await context.json();

        if (typeof payload?.error === "string") {
          message = payload.error;
        } else if (typeof payload?.message === "string") {
          message = payload.message;
        }
      } catch {
        // Mantém a mensagem original do SDK.
      }
    }

    throw new Error(message);
  }

  if (data === null) {
    throw new Error("O servidor não retornou uma resposta.");
  }

  return data;
}

function Checkout() {
  const [quantity, setQuantity] = useState(1);

  // Forma de pagamento
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>("PIX");

  const [cardLoading, setCardLoading] = useState(false);
  const [cardError, setCardError] = useState("");

  // Dados pessoais
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerCpf, setCustomerCpf] = useState("");

  // Autorização de marketing
  const [marketingConsent, setMarketingConsent] = useState(false);

  // Endereço
  const [cep, setCep] = useState("");
  const [address, setAddress] = useState<Address>({
    street: "",
    neighborhood: "",
    city: "",
    state: "",
  });

  const [loadingCep, setLoadingCep] = useState(false);
  const [cepError, setCepError] = useState("");

  const [number, setNumber] = useState("");
  const [complement, setComplement] = useState("");

  // Frete
  const [quotes, setQuotes] = useState<ShippingQuote[]>([]);
  const [selectedQuote, setSelectedQuote] =
    useState<ShippingQuote | null>(null);

  const [loadingShipping, setLoadingShipping] = useState(false);
  const [shippingError, setShippingError] = useState("");

  // Pedido
  const [savingOrder, setSavingOrder] = useState(false);
  const [orderError, setOrderError] = useState("");
  const [orderSuccess, setOrderSuccess] = useState("");
  const [orderId, setOrderId] = useState("");
  const [orderPublicToken, setOrderPublicToken] = useState("");

  // PIX
  const [pixLoading, setPixLoading] = useState(false);
  const [pixError, setPixError] = useState("");
  const [pixCopyPaste, setPixCopyPaste] = useState("");
  const [pixQrCodeImage, setPixQrCodeImage] = useState("");
  const [pixExpirationDate, setPixExpirationDate] = useState("");
  const [pixCopied, setPixCopied] = useState(false);
  const [pixCopyMessage, setPixCopyMessage] = useState("");

  const formatPrice = (value: number) =>
    value.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    });

  const formatCpf = (value: string) => {
    const digits = value.replace(/\D/g, "").slice(0, 11);

    return digits
      .replace(/(\d{3})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
  };

  const subtotal = UNIT_PRICE * quantity;
  const shippingPrice = selectedQuote?.price ?? 0;
  const total = subtotal + shippingPrice;

  // Consulta o endereço pelo CEP.
  const lookupCep = async (cleanCep: string) => {
    setLoadingCep(true);
    setCepError("");

    setAddress({
      street: "",
      neighborhood: "",
      city: "",
      state: "",
    });

    try {
      const response = await fetch(
        `https://viacep.com.br/ws/${cleanCep}/json/`,
      );

      if (!response.ok) {
        throw new Error("Não foi possível consultar o CEP.");
      }

      const data = await response.json();

      if (data.erro) {
        throw new Error("CEP não encontrado. Confira os números.");
      }

      setAddress({
        street: data.logradouro || "",
        neighborhood: data.bairro || "",
        city: data.localidade || "",
        state: data.uf || "",
      });
    } catch (error) {
      setCepError(
        error instanceof Error
          ? error.message
          : "Erro ao consultar o CEP.",
      );
    } finally {
      setLoadingCep(false);
    }
  };

  const handleCepChange = (value: string) => {
    const cleanCep = value.replace(/\D/g, "").slice(0, 8);

    setCep(cleanCep);
    setCepError("");
    setOrderError("");

    setAddress({
      street: "",
      neighborhood: "",
      city: "",
      state: "",
    });

    setQuotes([]);
    setSelectedQuote(null);
    setShippingError("");

    if (cleanCep.length === 8) {
      lookupCep(cleanCep);
    }
  };

  const changeQuantity = (newQuantity: number) => {
    const safeQuantity = Math.min(10, Math.max(1, newQuantity));

    setQuantity(safeQuantity);
    setQuotes([]);
    setSelectedQuote(null);
    setShippingError("");
    setOrderError("");
  };

  // Calcula o frete pelo Melhor Envio.
  const calculateShipping = async () => {
    const cleanCep = cep.replace(/\D/g, "");

    if (cleanCep.length !== 8) {
      setShippingError("Digite um CEP válido com 8 números.");
      return;
    }

    setLoadingShipping(true);
    setShippingError("");
    setQuotes([]);
    setSelectedQuote(null);
    setOrderError("");

    try {
      const data = await invokeStoreFunction<{
        quotes?: ShippingQuote[];
        error?: string;
      }>("melhor-envio-calculate", {
        cep: cleanCep,
        quantity,
      });

      if (!data.quotes || data.quotes.length === 0) {
        throw new Error(
          data.error ||
            "Nenhuma opção de entrega encontrada para este CEP.",
        );
      }

      const validQuotes = data.quotes.filter(
        (quote) =>
          typeof quote.quote_token === "string" &&
          quote.quote_token.length > 0 &&
          Number.isFinite(quote.price) &&
          quote.price >= 0,
      );

      if (validQuotes.length === 0) {
        throw new Error(
          "As opções de frete foram retornadas sem um token válido. Calcule novamente.",
        );
      }

      setQuotes(validQuotes);
    } catch (error) {
      setShippingError(
        error instanceof Error
          ? error.message
          : "Erro ao calcular o frete.",
      );
    } finally {
      setLoadingShipping(false);
    }
  };

  // Gera o PIX para um pedido já registrado.
  const handleGeneratePix = async (
    currentOrderId: string,
    currentPublicToken: string,
  ) => {
    if (!currentOrderId || !currentPublicToken) {
      setPixError("Token de autorização do pedido não encontrado.");
      return;
    }

    setPixLoading(true);
    setPixError("");
    setPixCopyMessage("");
    setPixCopied(false);

    try {
      const data = await invokeStoreFunction<{
        success?: boolean;
        error?: string;
        pix_copy_paste?: string;
        pix_qr_code_image?: string;
        pix_expiration_date?: string;
      }>("create-pix", {
        order_id: currentOrderId,
        public_token: currentPublicToken,
      });

      if (!data?.success) {
        throw new Error(data?.error || "Não foi possível gerar o PIX.");
      }

      if (!data.pix_copy_paste || !data.pix_qr_code_image) {
        throw new Error(
          "O PIX foi solicitado, mas os dados do QR Code não foram retornados.",
        );
      }

      setPixCopyPaste(data.pix_copy_paste);
      setPixQrCodeImage(data.pix_qr_code_image);
      setPixExpirationDate(data.pix_expiration_date || "");
    } catch (error) {
      setPixError(
        error instanceof Error
          ? error.message
          : "Erro ao gerar o PIX.",
      );
    } finally {
      setPixLoading(false);
    }
  };

  // Cria o checkout seguro do cartão no Asaas.
  const handleGenerateCardCheckout = async (
    currentOrderId: string,
    currentPublicToken: string,
  ) => {
    if (!currentOrderId || !currentPublicToken) {
      setCardError("Token de autorização do pedido não encontrado.");
      return;
    }

    setCardLoading(true);
    setCardError("");
    setOrderError("");

    try {
      const data = await invokeStoreFunction<{
        success?: boolean;
        error?: string;
        checkout_url?: string;
        checkout_id?: string;
      }>("create-card-checkout", {
        order_id: currentOrderId,
        public_token: currentPublicToken,
      });

      if (!data?.success || !data.checkout_url) {
        throw new Error(
          data?.error ||
            "Não foi possível iniciar o pagamento com cartão.",
        );
      }

      // Confere se o endereço retornado é do checkout oficial do Asaas.
      const checkoutUrl = new URL(data.checkout_url);

      if (
        checkoutUrl.protocol !== "https:" ||
        ![
          "asaas.com",  
          "www.asaas.com",
          "sandbox.asaas.com",
        ].includes(checkoutUrl.hostname)
      ) {
        throw new Error(
          "O endereço de pagamento retornado é inválido.",
        );
      }

      window.location.assign(checkoutUrl.toString());
    } catch (error) {
      setCardError(
        error instanceof Error
          ? error.message
          : "Erro ao iniciar pagamento com cartão.",
      );
    } finally {
      setCardLoading(false);
    }
  };

  // Copia o código PIX.
  const handleCopyPix = async () => {
    if (!pixCopyPaste) return;

    try {
      await navigator.clipboard.writeText(pixCopyPaste);
      setPixCopied(true);
      setPixCopyMessage("Código PIX copiado com sucesso!");
    } catch {
      setPixCopied(false);
      setPixCopyMessage(
        "Não foi possível copiar automaticamente. Selecione e copie o código acima.",
      );
    }
  };

  // Registra o pedido e inicia a forma de pagamento escolhida.
  const handleCreateOrder = async () => {
    if (orderId) {
      setOrderError("Este pedido já foi registrado.");
      return;
    }

    setOrderError("");
    setOrderSuccess("");
    setCardError("");
    setPixError("");

    const validationMessage = validateCheckoutDetails({
      customerName,
      customerEmail,
      customerPhone,
      customerCpf,
      zipCode: cep,
      street: address.street,
      number,
      neighborhood: address.neighborhood,
      city: address.city,
      state: address.state,
      loadingZipCode: loadingCep,
      hasShippingOption: Boolean(selectedQuote),
    });

    if (validationMessage) {
      setOrderError(validationMessage);
      return;
    }

    if (!selectedQuote?.quote_token) {
      setOrderError("Selecione uma opção de frete válida.");
      return;
    }

    const cleanCpf = customerCpf.replace(/\D/g, "");

    setSavingOrder(true);

    try {
      const data = await invokeStoreFunction<{
        success?: boolean;
        error?: string;
        order?: {
          id?: string;
          public_token?: string;
          total?: number;
        };
      }>("create-order", {
        customer_name: customerName.trim(),
        customer_email: customerEmail.trim(),
        customer_phone: customerPhone.trim(),
        customer_cpf: cleanCpf,

        zip_code: cep,
        street: address.street.trim(),
        number: number.trim(),
        complement: complement.trim(),
        neighborhood: address.neighborhood.trim(),
        city: address.city.trim(),
        state: address.state.trim(),

        quantity,

        // O servidor consulta o preço e o serviço
        // diretamente na tabela shipping_quotes.
        quote_token: selectedQuote.quote_token,

        marketing_consent: marketingConsent,
      });

      if (
        !data.success ||
        !data.order?.id ||
        !data.order?.public_token
      ) {
        throw new Error(
          data.error || "O pedido não retornou uma confirmação válida.",
        );
      }

      const newOrderId = data.order.id;
      const newOrderPublicToken = data.order.public_token;

      setOrderId(newOrderId);
      setOrderPublicToken(newOrderPublicToken);
      setOrderSuccess("Seu pedido foi registrado com sucesso!");

      if (paymentMethod === "PIX") {
        await handleGeneratePix(newOrderId, newOrderPublicToken);
      } else {
        await handleGenerateCardCheckout(newOrderId, newOrderPublicToken);
      }
    } catch (error) {
      setOrderError(
        error instanceof Error
          ? error.message
          : "Erro ao registrar o pedido.",
      );
    } finally {
      setSavingOrder(false);
    }
  };

  const qrCodeSrc = pixQrCodeImage
    ? pixQrCodeImage.startsWith("data:")
      ? pixQrCodeImage
      : `data:image/png;base64,${pixQrCodeImage}`
    : "";

  return (
    <div className="min-h-screen bg-[#f3f1ec] text-[#24231f]">
      {/* CABEÇALHO */}
      <header className="border-b border-[#c6b18f]/30 bg-white shadow-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-5">
          <Link
            to="/"
            aria-label="Voltar ao Instituto Acesso Global"
            className="flex items-center gap-3"
          >
            <span className="grid h-10 w-10 place-items-center border border-[#071a35] font-semibold text-[#071a35]">
              AG
            </span>

            <span className="leading-none">
              <span className="block text-[0.58rem] font-semibold uppercase tracking-[0.2em] text-[#77736c]">
                Instituto
              </span>
              <span className="mt-1 block text-sm font-bold uppercase tracking-[0.1em] text-[#071a35]">
                Acesso Global
              </span>
            </span>
          </Link>

          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-full border border-black/15 px-4 py-2.5 text-xs font-semibold transition hover:border-[#071a35] hover:bg-[#071a35] hover:text-white"
          >
            <ArrowLeft size={15} />
            <span className="hidden sm:inline">Voltar ao site</span>
            <span className="sm:hidden">Voltar</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10 md:py-14">
        
{/* INTRODUÇÃO COM FAIXA DE PONTA A PONTA */}
<section className="relative isolate mb-10 py-8 text-[#f8f3ed] before:absolute before:inset-y-0 before:left-1/2 before:z-[-1] before:w-screen before:-translate-x-1/2 before:bg-[#87463d]">

  <Link
    to="/#livraria"
    className="mb-6 inline-flex items-center gap-2 text-xs font-medium text-white/80 transition hover:text-white"
  >
    <ArrowLeft size={14} />
    Voltar para a Livraria
  </Link>

  <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-white/70">
    Livraria Instituto Acesso Global
  </p>

  <h1 className="text-3xl font-bold tracking-tight text-white md:text-4xl">
    Finalize seu pedido.
  </h1>

  <p className="mt-2 text-sm text-white/75">
    Preencha seus dados para receber o livro Intimus.
  </p>

</section>


        <div className="grid gap-12 lg:grid-cols-[1fr_380px]">
          <section className="order-2 space-y-10 lg:order-1">
            {/* DADOS PESSOAIS */}
            <div>
              <h2 className="mb-5 flex items-center gap-3 text-lg font-bold text-[#071a35]">
                01. Seus dados
              </h2>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-sm">
                  Nome completo
                  <input
                    type="text"
                    value={customerName}
                    onChange={(event) =>
                      setCustomerName(event.target.value)
                    }
                    placeholder="Seu nome"
                    autoComplete="name"
                    className="mt-2 w-full rounded-lg border border-black/15 bg-white px-4 py-3 outline-none transition focus:border-[#9a8061] focus:ring-2 focus:ring-[#9a8061]/15"
                  />
                </label>

                <label className="text-sm">
                  E-mail
                  <input
                    type="email"
                    value={customerEmail}
                    onChange={(event) =>
                      setCustomerEmail(event.target.value)
                    }
                    placeholder="seu@email.com"
                    autoComplete="email"
                    className="mt-2 w-full rounded-lg border border-black/15 bg-white px-4 py-3 outline-none transition focus:border-[#9a8061] focus:ring-2 focus:ring-[#9a8061]/15"
                  />
                </label>

                <label className="text-sm">
                  Telefone / WhatsApp
                  <input
                    type="tel"
                    value={customerPhone}
                    onChange={(event) =>
                      setCustomerPhone(event.target.value)
                    }
                    placeholder="(00) 00000-0000"
                    autoComplete="tel"
                    className="mt-2 w-full rounded-lg border border-black/15 bg-white px-4 py-3 outline-none transition focus:border-[#9a8061] focus:ring-2 focus:ring-[#9a8061]/15"
                  />
                </label>

                <label className="text-sm">
                  CPF
                  <input
                    type="text"
                    inputMode="numeric"
                    value={customerCpf}
                    onChange={(event) =>
                      setCustomerCpf(formatCpf(event.target.value))
                    }
                    placeholder="000.000.000-00"
                    autoComplete="off"
                    maxLength={14}
                    className="mt-2 w-full rounded-lg border border-black/15 bg-white px-4 py-3 outline-none transition focus:border-[#9a8061] focus:ring-2 focus:ring-[#9a8061]/15"
                  />
                  <span className="mt-1 block text-xs text-[#999187]">
                    Necessário para emissão da cobrança.
                  </span>
                </label>

                {/* AUTORIZAÇÃO DE MARKETING */}
                <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-black/10 bg-white p-4 text-sm sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={marketingConsent}
                    onChange={(event) =>
                      setMarketingConsent(event.target.checked)
                    }
                    className="mt-1 h-4 w-4 shrink-0 accent-[#9a8061]"
                  />

                  <span>
                    <span className="block font-medium text-[#24231f]">
                      Quero receber novidades do Instituto Acesso Global
                    </span>

                    <span className="mt-1 block text-xs leading-relaxed text-[#77736c]">
                      Autorizo o envio de conteúdos, novidades e ofertas por
                      e-mail e WhatsApp. Posso cancelar o recebimento quando
                      quiser. Essa autorização é opcional e não interfere na
                      compra.
                    </span>
                  </span>
                </label>
              </div>
            </div>

            {/* ENDEREÇO */}
            <div>
              <h2 className="mb-5 flex items-center gap-3 text-lg font-bold text-[#071a35]">
                02. Endereço de entrega
              </h2>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="text-sm sm:col-span-2">
                  <label htmlFor="cep">CEP</label>

                  <input
                    id="cep"
                    type="text"
                    value={cep}
                    onChange={(event) =>
                      handleCepChange(event.target.value)
                    }
                    placeholder="00000-000"
                    autoComplete="postal-code"
                    maxLength={9}
                    className="mt-2 w-full rounded-lg border border-black/15 bg-white px-4 py-3 outline-none focus:border-[#9a8061] focus:ring-2 focus:ring-[#9a8061]/15"
                  />

                  {loadingCep && (
                    <p className="mt-2 text-xs text-[#77736c]">
                      Consultando endereço...
                    </p>
                  )}

                  {cepError && (
                    <p className="mt-2 text-xs text-red-600">
                      {cepError}
                    </p>
                  )}

                  {!loadingCep && !cepError && address.city && (
                    <p className="mt-2 text-xs text-green-700">
                      <span className="font-medium">
                        Endereço encontrado:
                      </span>{" "}
                      {address.city} - {address.state}
                    </p>
                  )}
                </div>

                <label className="text-sm sm:col-span-2">
                  Rua / Avenida
                  <input
                    type="text"
                    value={address.street}
                    onChange={(event) =>
                      setAddress({
                        ...address,
                        street: event.target.value,
                      })
                    }
                    placeholder="Nome da rua"
                    autoComplete="street-address"
                    className="mt-2 w-full rounded-lg border border-black/15 bg-white px-4 py-3 outline-none focus:border-[#9a8061] focus:ring-2 focus:ring-[#9a8061]/15"
                  />
                </label>

                <label className="text-sm">
                  Número
                  <input
                    type="text"
                    value={number}
                    onChange={(event) => setNumber(event.target.value)}
                    placeholder="Número"
                    className="mt-2 w-full rounded-lg border border-black/15 bg-white px-4 py-3 outline-none focus:border-[#9a8061] focus:ring-2 focus:ring-[#9a8061]/15"
                  />
                </label>

                <label className="text-sm">
                  Complemento
                  <input
                    type="text"
                    value={complement}
                    onChange={(event) =>
                      setComplement(event.target.value)
                    }
                    placeholder="Apartamento, bloco..."
                    className="mt-2 w-full rounded-lg border border-black/15 bg-white px-4 py-3 outline-none focus:border-[#9a8061] focus:ring-2 focus:ring-[#9a8061]/15"
                  />
                </label>

                <label className="text-sm">
                  Bairro
                  <input
                    type="text"
                    value={address.neighborhood}
                    onChange={(event) =>
                      setAddress({
                        ...address,
                        neighborhood: event.target.value,
                      })
                    }
                    placeholder="Bairro"
                    className="mt-2 w-full rounded-lg border border-black/15 bg-white px-4 py-3 outline-none focus:border-[#9a8061] focus:ring-2 focus:ring-[#9a8061]/15"
                  />
                </label>

                <label className="text-sm">
                  Cidade
                  <input
                    type="text"
                    value={address.city}
                    onChange={(event) =>
                      setAddress({
                        ...address,
                        city: event.target.value,
                      })
                    }
                    placeholder="Cidade"
                    className="mt-2 w-full rounded-lg border border-black/15 bg-white px-4 py-3 outline-none focus:border-[#9a8061] focus:ring-2 focus:ring-[#9a8061]/15"
                  />
                </label>

                <label className="text-sm">
                  Estado
                  <input
                    type="text"
                    value={address.state}
                    onChange={(event) =>
                      setAddress({
                        ...address,
                        state: event.target.value.toUpperCase(),
                      })
                    }
                    placeholder="UF"
                    maxLength={2}
                    className="mt-2 w-full rounded-lg border border-black/15 bg-white px-4 py-3 uppercase outline-none focus:border-[#9a8061] focus:ring-2 focus:ring-[#9a8061]/15"
                  />
                </label>

                {/* CALCULAR FRETE */}
                <div className="sm:col-span-2">
                  <button
                    type="button"
                    onClick={calculateShipping}
                    disabled={loadingShipping || loadingCep || !!orderId}
                    className="w-full rounded-xl bg-[#9a8061] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#80694f] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {loadingShipping
                      ? "Calculando frete..."
                      : "Calcular frete"}
                  </button>

                  {shippingError && (
                    <p className="mt-2 text-sm text-red-600">
                      {shippingError}
                    </p>
                  )}
                </div>

                {/* OPÇÕES DE ENTREGA */}
                {quotes.length > 0 && (
                  <div className="space-y-3 sm:col-span-2">
                    <p className="text-sm font-medium">
                      Escolha a opção de entrega:
                    </p>

                    {quotes.map((quote) => (
                      <label
                        key={quote.quote_token}
                        className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg border p-4 transition ${
                          selectedQuote?.quote_token === quote.quote_token
                            ? "border-[#9a8061] bg-[#c6b18f]/15 ring-1 ring-[#9a8061]/20"
                            : "border-black/10 bg-white"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <input
                            type="radio"
                            name="shipping"
                            checked={
                              selectedQuote?.quote_token === quote.quote_token
                            }
                            disabled={!!orderId}
                            onChange={() => setSelectedQuote(quote)}
                          />

                          <div>
                            <p className="text-sm font-semibold">
                              {quote.label ||
                                `${quote.company} — ${quote.name}`}
                            </p>

                            <p className="mt-1 text-xs text-[#77736c]">
                              Prazo estimado: {quote.delivery_time} dias úteis
                            </p>
                          </div>
                        </div>

                        <span className="whitespace-nowrap text-sm font-semibold">
                          {formatPrice(quote.price)}
                        </span>
                      </label>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-2 text-xs text-[#77736c] sm:col-span-2">
                  <Truck size={16} />
                  Frete calculado diretamente pelo Melhor Envio.
                </div>
              </div>
            </div>

            {/* FINALIZAR PEDIDO — MOBILE */}
            <div className="border-t border-[#c6b18f]/40 pt-6 lg:hidden">
              <div className="mb-4 rounded-xl border border-[#c6b18f]/30 bg-[#c6b18f]/10 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#9a8061]">
                  Resumo da compra
                </p>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-sm text-[#77736c]">
                    Total do pedido
                  </span>
                  <span className="text-xl font-bold text-[#071a35]">
                    {formatPrice(total)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCreateOrder}
                disabled={savingOrder || !selectedQuote || !!orderId}
                className="w-full rounded-xl bg-[#071a35] px-5 py-4 text-sm font-bold uppercase tracking-[0.08em] text-white shadow-lg shadow-[#071a35]/15 transition hover:bg-[#12345c] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {savingOrder
                  ? "Registrando pedido..."
                  : orderId
                    ? "Pedido registrado"
                    : "Finalizar pedido"}
              </button>

              {orderError && (
                <p className="mt-3 break-words text-sm text-red-600">
                  {orderError}
                </p>
              )}

              <p className="mt-3 text-center text-xs text-[#77736c]">
                Seus dados são usados somente para processar o pedido.
              </p>
            </div>
          </section>

          {/* RESUMO DO PEDIDO */}
          <aside className="order-1 lg:order-2">
            <div className="rounded-2xl border border-[#c6b18f]/40 bg-white p-6 shadow-sm">
              <h2 className="mb-6 text-lg font-semibold">
                Resumo do pedido
              </h2>

              <div className="mb-6 flex gap-4">
                <div className="h-32 w-24 shrink-0 overflow-hidden rounded-lg bg-[#eeece7]">
                  <img
                    src={intimusCover}
                    alt="Capa do livro Intimus"
                    className="h-full w-full object-cover"
                  />
                </div>

                <div className="flex flex-1 flex-col justify-between">
                  <div>
                    <h3 className="font-semibold">Intimus</h3>

                    <p className="mt-1 text-xs text-[#77736c]">
                      Livro físico · 178 páginas
                    </p>

                    <p className="mt-2 text-sm">
                      {formatPrice(UNIT_PRICE)}
                    </p>
                  </div>

                  <div className="flex w-fit items-center gap-3 rounded-lg border border-black/10 px-3 py-2">
                    <button
                      type="button"
                      aria-label="Diminuir quantidade"
                      disabled={quantity <= 1 || !!orderId}
                      onClick={() => changeQuantity(quantity - 1)}
                      className="disabled:opacity-30"
                    >
                      <Minus size={14} />
                    </button>

                    <span className="min-w-4 text-center text-sm">
                      {quantity}
                    </span>

                    <button
                      type="button"
                      aria-label="Aumentar quantidade"
                      disabled={quantity >= 10 || !!orderId}
                      onClick={() => changeQuantity(quantity + 1)}
                      className="disabled:opacity-30"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                </div>
              </div>

              {/* VALORES */}
              <div className="space-y-3 border-t border-black/10 pt-5 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#77736c]">
                    Subtotal ({quantity}{" "}
                    {quantity === 1 ? "livro" : "livros"})
                  </span>

                  <span>{formatPrice(subtotal)}</span>
                </div>

                <div className="flex justify-between">
                  <span className="text-[#77736c]">Frete</span>

                  <span>
                    {selectedQuote
                      ? formatPrice(shippingPrice)
                      : "A calcular"}
                  </span>
                </div>

                <div className="flex justify-between border-t border-black/10 pt-4 text-base font-semibold">
                  <span>Total</span>
                  <span>{formatPrice(total)}</span>
                </div>
              </div>

              {/* FORMA DE PAGAMENTO */}
              <div className="mt-6 border-t border-black/10 pt-5">
                <h3 className="mb-4 text-sm font-semibold">
                  Forma de pagamento
                </h3>

                <div className="space-y-3">
                  <label
                    className={`flex cursor-pointer items-center gap-3 rounded-lg border p-4 transition ${
                      paymentMethod === "PIX"
                        ? "border-[#9a8061] bg-[#c6b18f]/15 ring-1 ring-[#9a8061]/20"
                        : "border-black/10"
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="PIX"
                      checked={paymentMethod === "PIX"}
                      disabled={!!orderId}
                      onChange={() => setPaymentMethod("PIX")}
                    />

                    <div className="flex-1">
                      <p className="text-sm font-semibold">PIX</p>
                      <p className="mt-1 text-xs text-[#77736c]">
                        Pagamento rápido com QR Code ou código copia e cola.
                      </p>
                    </div>
                  </label>

                  <label
                    className={`flex cursor-pointer items-center gap-3 rounded-lg border p-4 transition ${
                      paymentMethod === "CREDIT_CARD"
                        ? "border-[#9a8061] bg-[#c6b18f]/15 ring-1 ring-[#9a8061]/20"
                        : "border-black/10"
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="CREDIT_CARD"
                      checked={paymentMethod === "CREDIT_CARD"}
                      disabled={!!orderId}
                      onChange={() => setPaymentMethod("CREDIT_CARD")}
                    />

                    <div className="flex-1">
                      <p className="text-sm font-semibold">
                        Cartão de crédito
                      </p>
                      <p className="mt-1 text-xs text-[#77736c]">
                        À vista ou parcelado em até 6 vezes.
                      </p>
                    </div>
                  </label>
                </div>
              </div>

              {/* FINALIZAR PEDIDO */}
              <button
                type="button"
                onClick={handleCreateOrder}
                disabled={savingOrder || !selectedQuote || !!orderId}
                className="mt-6 w-full rounded-xl bg-[#071a35] px-5 py-4 text-sm font-bold uppercase tracking-[0.06em] text-white shadow-lg shadow-[#071a35]/15 transition hover:bg-[#12345c] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {savingOrder
                  ? "Registrando pedido..."
                  : orderId
                    ? "Pedido registrado"
                    : paymentMethod === "PIX"
                      ? "Finalizar e gerar PIX"
                      : "Continuar para pagamento"}
              </button>

              {orderError && (
                <p className="mt-3 break-words text-sm text-red-600">
                  {orderError}
                </p>
              )}

              {/* CONFIRMAÇÃO DO PEDIDO */}
              {orderSuccess && (
                <div className="mt-4 rounded-lg border border-green-200 bg-green-50 p-4">
                  <p className="text-sm font-semibold text-green-800">
                    {orderSuccess}
                  </p>

                  <p className="mt-2 break-all text-xs text-green-700">
                    Número do pedido: {orderId}
                  </p>
                </div>
              )}

              {/* ÁREA DO PIX */}
              {orderId && paymentMethod === "PIX" && (
                <div className="mt-5 rounded-xl border border-black/10 bg-[#faf9f6] p-4">
                  <h3 className="text-base font-semibold">
                    Pagamento via PIX
                  </h3>

                  {pixLoading && (
                    <div className="py-6 text-center">
                      <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-4 border-[#dedbd3] border-t-[#9a8061]" />
                      <p className="text-sm text-[#77736c]">
                        Gerando seu PIX...
                      </p>
                    </div>
                  )}

                  {pixError && !pixLoading && (
                    <div className="mt-3">
                      <p className="text-sm text-red-600">
                        {pixError}
                      </p>

                      <button
                        type="button"
                        onClick={() => handleGeneratePix(orderId, orderPublicToken)}
                        disabled={pixLoading}
                        className="mt-3 w-full rounded-lg bg-[#24231f] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#444139] disabled:opacity-50"
                      >
                        Tentar gerar PIX novamente
                      </button>
                    </div>
                  )}

                  {pixCopyPaste && qrCodeSrc && !pixLoading && (
                    <div className="mt-4">
                      <p className="text-sm text-[#77736c]">
                        Escaneie o QR Code abaixo com o aplicativo do seu banco:
                      </p>

                      <div className="mx-auto mt-4 flex max-w-[240px] items-center justify-center rounded-xl border border-black/10 bg-white p-3">
                        <img
                          src={qrCodeSrc}
                          alt="QR Code para pagamento via PIX"
                          className="h-auto w-full"
                        />
                      </div>

                      <p className="mt-4 text-sm font-medium">
                        Ou copie o código PIX:
                      </p>

                      <textarea
                        readOnly
                        value={pixCopyPaste}
                        rows={4}
                        className="mt-2 w-full resize-none break-all rounded-lg border border-black/15 bg-white p-3 text-xs leading-relaxed outline-none"
                        onFocus={(event) => event.target.select()}
                      />

                      <button
                        type="button"
                        onClick={handleCopyPix}
                        className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-[#071a35] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#12345c]"
                      >
                        {pixCopied ? (
                          <>
                            <Check size={16} />
                            Código copiado
                          </>
                        ) : (
                          <>
                            <Copy size={16} />
                            Copiar código PIX
                          </>
                        )}
                      </button>

                      {pixCopyMessage && (
                        <p className="mt-2 text-center text-xs text-[#77736c]">
                          {pixCopyMessage}
                        </p>
                      )}

                      {pixExpirationDate && (
                        <p className="mt-4 text-center text-xs text-[#77736c]">
                          Expiração do PIX: {pixExpirationDate}
                        </p>
                      )}

                      <p className="mt-3 text-center text-xs leading-relaxed text-[#77736c]">
                        Após realizar o pagamento, aguarde a confirmação.
                        Não feche esta página antes de copiar os dados do PIX.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* ÁREA DO CARTÃO */}
              {orderId && paymentMethod === "CREDIT_CARD" && (
                <div className="mt-5 rounded-xl border border-black/10 bg-[#faf9f6] p-4">
                  <h3 className="text-base font-semibold">
                    Pagamento com cartão
                  </h3>

                  {cardLoading && (
                    <div className="py-6 text-center">
                      <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-4 border-[#dedbd3] border-t-[#9a8061]" />
                      <p className="text-sm text-[#77736c]">
                        Preparando pagamento seguro...
                      </p>
                    </div>
                  )}

                  {cardError && !cardLoading && (
                    <div className="mt-3">
                      <p className="text-sm text-red-600">
                        {cardError}
                      </p>

                      <button
                        type="button"
                        onClick={() => handleGenerateCardCheckout(orderId, orderPublicToken)}
                        disabled={cardLoading}
                        className="mt-3 w-full rounded-lg bg-[#071a35] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#12345c] disabled:opacity-50"
                      >
                        Tentar novamente
                      </button>
                    </div>
                  )}

                  {!cardLoading && !cardError && (
                    <p className="mt-3 text-sm leading-relaxed text-[#77736c]">
                      Seu pedido foi registrado. Você será direcionado ao
                      ambiente seguro do Asaas para informar os dados do cartão
                      e escolher entre pagamento à vista ou parcelamento em até
                      6 vezes.
                    </p>
                  )}
                </div>
              )}

              <p className="mt-5 text-center text-xs leading-relaxed text-[#999187]">
                O valor do frete será adicionado após informar o CEP e
                selecionar a opção de entrega.
              </p>
            </div>

            <div className="mt-4 text-center text-xs text-[#77736c]">
              Seus dados são usados para processar o pedido.
            </div>
          </aside>
        </div>

        {/* RODAPÉ */}
        <footer className="mt-16 flex flex-col items-center justify-between gap-4 border-t border-black/10 pt-6 text-xs text-[#77736c] sm:flex-row">
          <span>© {new Date().getFullYear()} Instituto Acesso Global</span>

          <Link
            to="/"
            className="inline-flex items-center gap-1 transition hover:text-[#071a35]"
          >
            Voltar ao site
            <ArrowUpRight size={13} />
          </Link>
        </footer>
      </main>

      {/* BOTÃO FLUTUANTE — FALE CONOSCO */}
      <a
        href="https://wa.me/5511999936035?text=Ol%C3%A1!%20Gostaria%20de%20tirar%20uma%20d%C3%BAvida%20sobre%20o%20livro%20Intimus."
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Fale conosco pelo WhatsApp"
        className="fixed bottom-5 right-4 z-50 inline-flex items-center gap-2 rounded-full bg-[#25D366] px-4 py-3 text-sm font-semibold text-white shadow-xl shadow-black/15 transition-all duration-300 hover:-translate-y-1 hover:bg-[#1ebe5d] focus:outline-none focus:ring-4 focus:ring-[#25D366]/30 sm:bottom-7 sm:right-7 sm:px-5 sm:py-3.5"
      >
        <MessageCircle size={21} />
        <span>Fale conosco</span>
      </a>
    </div>
  );
}

export default Checkout;
