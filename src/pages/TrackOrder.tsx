
import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  Loader2,
  Package,
  PackageCheck,
  Truck,
  MapPin,
  AlertCircle,
  RefreshCw,
  Search,
  Mail,
  UserRound,
} from "lucide-react";

type TrackingEvent = {
  id: string;
  order_id: string;
  status: string;
  description: string;
  location: string | null;
  event_date: string;
};

type TrackingOrder = {
  id: string;
  shipping_status: string;
  tracking_code: string | null;
  tracking_url: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
  created_at: string;
  events: TrackingEvent[];
};

const statusLabels: Record<string, string> = {
  pending: "Aguardando postagem",
  posted: "Objeto postado",
  in_transit: "Em trânsito",
  out_for_delivery: "Saiu para entrega",
  delivered: "Entregue",
  returned: "Objeto devolvido",
  exception: "Ocorrência na entrega",
};

function formatDate(date: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
}

function formatCpf(value: string) {
  const numbers = value.replace(/\D/g, "").slice(0, 11);

  return numbers
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
}

function OrderCard({ order }: { order: TrackingOrder }) {
  const events = order.events ?? [];

  const currentStatus = events.length
    ? events[events.length - 1].status
    : order.shipping_status || "pending";

  const isDelivered = currentStatus === "delivered";

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-[#e6e1d8] bg-white p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-wider text-[#928b7e]">
              Pedido realizado em
            </p>

            <p className="mt-2 text-sm font-medium">
              {formatDate(order.created_at)}
            </p>

            <p className="mt-4 text-xs uppercase tracking-wider text-[#928b7e]">
              Status do pedido
            </p>

            <h2 className="mt-2 text-xl font-semibold">
              {statusLabels[currentStatus] ?? "Em atualização"}
            </h2>
          </div>

          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#eeece5]">
            {isDelivered ? (
              <PackageCheck size={22} />
            ) : currentStatus === "pending" ? (
              <Clock3 size={22} />
            ) : (
              <Truck size={22} />
            )}
          </div>
        </div>

        <div className="mt-6 border-t border-[#eeeae3] pt-5">
          <p className="text-xs text-[#928b7e]">
            Código de rastreamento
          </p>

          {order.tracking_code ? (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
              <span className="font-mono text-base font-semibold tracking-wide">
                {order.tracking_code}
              </span>

              {order.tracking_url && (
                <a
                  href={order.tracking_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-medium underline underline-offset-4"
                >
                  Consultar código
                </a>
              )}
            </div>
          ) : (
            <p className="mt-2 text-sm leading-6 text-[#77736b]">
              Seu pedido ainda está aguardando a postagem. Assim que
              ele for enviado, o código de rastreamento aparecerá aqui.
            </p>
          )}
        </div>

        {isDelivered && order.delivered_at && (
          <div className="mt-5 flex items-center gap-2 rounded-xl bg-[#f0f2eb] p-4 text-sm text-[#536047]">
            <CheckCircle2 size={19} />
            Pedido entregue em {formatDate(order.delivered_at)}.
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-[#e6e1d8] bg-white p-6 sm:p-8">
        <h2 className="text-lg font-semibold">
          Histórico de movimentações
        </h2>

        {events.length > 0 ? (
          <div className="mt-7">
            {events.map((event, index) => {
              const isLast = index === events.length - 1;

              return (
                <div
                  key={event.id}
                  className="relative flex gap-4 pb-8 last:pb-0"
                >
                  {!isLast && (
                    <div className="absolute left-[11px] top-7 h-full w-px bg-[#e5e0d7]" />
                  )}

                  <div className="relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#eeece5]">
                    {isLast ? (
                      <CheckCircle2 size={16} />
                    ) : (
                      <div className="h-2 w-2 rounded-full bg-[#aaa294]" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">
                      {statusLabels[event.status] ?? event.status}
                    </p>

                    <p className="mt-1 text-sm leading-6 text-[#77736b]">
                      {event.description}
                    </p>

                    {event.location && (
                      <p className="mt-2 flex items-center gap-1 text-xs text-[#928b7e]">
                        <MapPin size={13} />
                        {event.location}
                      </p>
                    )}

                    <p className="mt-2 text-xs text-[#aaa397]">
                      {formatDate(event.event_date)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="mt-6 rounded-xl bg-[#f7f5f1] p-5">
            <Clock3
              size={21}
              className="mb-3 text-[#928b7e]"
            />

            <p className="text-sm font-medium">
              Aguardando a postagem
            </p>

            <p className="mt-1 text-sm leading-6 text-[#77736b]">
              Assim que seu pedido for postado, as informações de
              rastreamento aparecerão aqui.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}

export default function TrackOrder() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");

  const [cpf, setCpf] = useState("");
  const [email, setEmail] = useState("");

  const [orders, setOrders] = useState<TrackingOrder[]>([]);
  const [loading, setLoading] = useState(Boolean(token));
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(Boolean(token));

  const loadTracking = useCallback(
    async (credentials?: { cpf: string; email: string }) => {
      setLoading(true);
      setError("");
      setOrders([]);

      try {
        const body = token
          ? { token }
          : {
              cpf: credentials?.cpf.replace(/\D/g, ""),
              email: credentials?.email.trim().toLowerCase(),
            };

        const { data, error: functionError } =
          await supabase.functions.invoke("track-order", {
            body,
          });

        if (functionError) {
          throw new Error(
            data?.error || "Não foi possível consultar os pedidos.",
          );
        }

        if (data?.error) {
          throw new Error(data.error);
        }

        if (!Array.isArray(data?.orders) || data.orders.length === 0) {
          throw new Error(
            "Não foi possível localizar as informações dos pedidos.",
          );
        }

        setOrders(data.orders);
        setSearched(true);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Não foi possível consultar seus pedidos.",
        );
        setSearched(true);
      } finally {
        setLoading(false);
      }
    },
    [token],
  );

  useEffect(() => {
    if (token) {
      void loadTracking();
    }
  }, [token, loadTracking]);

  const handleSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (cpf.replace(/\D/g, "").length !== 11) {
      setError("Confira se o CPF foi preenchido corretamente.");
      return;
    }

    if (!email.trim()) {
      setError("Informe o e-mail utilizado na compra.");
      return;
    }

    void loadTracking({ cpf, email });
  };

  const handleNewSearch = () => {
    setOrders([]);
    setError("");
    setCpf("");
    setEmail("");
    setSearched(false);
  };

  return (
    <main className="min-h-screen bg-[#f5f3ef] px-5 py-10 text-[#24231f]">
      <div className="mx-auto max-w-2xl">
        <a
          href="/"
          className="mb-10 inline-flex items-center gap-2 text-sm text-[#77736b] transition hover:text-black"
        >
          <ArrowLeft size={16} />
          Voltar ao Instituto
        </a>

        <header className="mb-8">
          <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-full bg-[#e8e4dc]">
            <Package size={23} />
          </div>

          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#928b7e]">
            Instituto Acesso Global
          </p>

          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Acompanhe seu pedido
          </h1>

          <p className="mt-3 text-sm leading-6 text-[#77736b]">
            Informe seus dados de compra para acompanhar a entrega
            do seu livro Intimus.
          </p>
        </header>

        {!token && orders.length === 0 && (
          <section className="mb-5 rounded-2xl border border-[#e6e1d8] bg-white p-6 sm:p-8">
            <div className="mb-6">
              <h2 className="text-lg font-semibold">
                Consulte seus pedidos
              </h2>

              <p className="mt-2 text-sm leading-6 text-[#77736b]">
                Utilize o mesmo CPF e e-mail informados no momento da compra.
              </p>
            </div>

            <form onSubmit={handleSearch} className="space-y-5">
              <div>
                <label
                  htmlFor="tracking-cpf"
                  className="mb-2 block text-sm font-medium"
                >
                  CPF utilizado na compra
                </label>

                <div className="relative">
                  <UserRound
                    size={18}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-[#928b7e]"
                  />

                  <input
                    id="tracking-cpf"
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="000.000.000-00"
                    value={cpf}
                    onChange={(event) =>
                      setCpf(formatCpf(event.target.value))
                    }
                    maxLength={14}
                    className="w-full rounded-xl border border-[#e6e1d8] bg-[#fcfbf9] py-4 pl-12 pr-4 text-base outline-none transition focus:border-[#928b7e]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="tracking-email"
                  className="mb-2 block text-sm font-medium"
                >
                  E-mail utilizado na compra
                </label>

                <div className="relative">
                  <Mail
                    size={18}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-[#928b7e]"
                  />

                  <input
                    id="tracking-email"
                    type="email"
                    autoComplete="email"
                    placeholder="seuemail@exemplo.com"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    maxLength={254}
                    className="w-full rounded-xl border border-[#e6e1d8] bg-[#fcfbf9] py-4 pl-12 pr-4 text-base outline-none transition focus:border-[#928b7e]"
                  />
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-3 rounded-xl bg-[#f8eeeb] p-4 text-sm leading-6 text-[#965746]"
                >
                  <AlertCircle size={19} className="mt-0.5 shrink-0" />
                  <p>{error}</p>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#282720] px-6 py-4 text-sm font-medium text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 size={18} className="animate-spin" />
                    Consultando pedidos...
                  </>
                ) : (
                  <>
                    <Search size={18} />
                    Consultar meus pedidos
                  </>
                )}
              </button>
            </form>

            <p className="mt-5 text-center text-xs leading-5 text-[#928b7e]">
              Seus dados são utilizados exclusivamente para localizar seus
              pedidos.
            </p>
          </section>
        )}

        {loading && (
          <div className="rounded-2xl border border-[#e6e1d8] bg-white p-10 text-center">
            <Loader2
              className="mx-auto mb-4 animate-spin text-[#8b806d]"
              size={30}
            />
            <p className="text-sm text-[#77736b]">
              Consultando informações dos pedidos...
            </p>
          </div>
        )}

        {!loading && error && (token || searched) && (
          <div className="rounded-2xl border border-[#eadbd5] bg-white p-8 text-center">
            <AlertCircle
              className="mx-auto mb-4 text-[#a45d4b]"
              size={32}
            />

            <h2 className="text-lg font-semibold">
              Não foi possível localizar o pedido
            </h2>

            <p className="mt-2 text-sm leading-6 text-[#77736b]">
              {error}
            </p>

            <button
              onClick={() =>
                token ? void loadTracking() : handleNewSearch()
              }
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#282720] px-5 py-3 text-sm text-white transition hover:bg-black"
            >
              <RefreshCw size={15} />
              Tentar novamente
            </button>
          </div>
        )}

        {!loading && orders.length > 0 && (
          <div className="space-y-5">
            {!token && (
              <div className="rounded-2xl border border-[#e6e1d8] bg-white p-5">
                <p className="text-sm text-[#77736b]">
                  Encontramos
                </p>

                <h2 className="mt-1 text-xl font-semibold">
                  {orders.length}{" "}
                  {orders.length === 1 ? "pedido" : "pedidos"}
                </h2>

                <p className="mt-2 text-sm text-[#77736b]">
                  Confira abaixo o acompanhamento de cada pedido.
                </p>
              </div>
            )}

            {orders.map((order) => (
              <OrderCard key={order.id} order={order} />
            ))}

            {!token && (
              <button
                onClick={handleNewSearch}
                className="flex w-full items-center justify-center gap-2 rounded-full border border-[#dcd6cb] bg-transparent px-6 py-3 text-sm font-medium text-[#5f5a50] transition hover:bg-white"
              >
                <Search size={16} />
                Consultar outro CPF
              </button>
            )}

            <p className="px-3 text-center text-xs leading-5 text-[#928b7e]">
              As informações são atualizadas conforme as movimentações
              registradas no sistema.
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
