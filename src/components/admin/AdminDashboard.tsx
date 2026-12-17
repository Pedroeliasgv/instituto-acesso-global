
import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Package,
  ShoppingBag,
  Wallet,
  X,
} from "lucide-react";

type AdminOrder = {
  id: string;
  customer_name: string;
  customer_email?: string;
  quantity: number;
  total: number;
  payment_status: string;
  created_at: string;
};

type Period = "7" | "30" | "all";

type ChartItem = {
  label: string;
  revenue: number;
  orders: number;
};

type Props = {
  totalOrders: number;
  revenue: number;
  pendingOrders: number;
  paidOrders: number;
  stock: number | null;
  minimumStock: number;
  recentOrders: AdminOrder[];
  orders?: AdminOrder[];
  onOpenOrders: () => void;
  onOpenInventory: () => void;
};

const TARGET = 50;

const money = (value: number) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value / 100);

const dateKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const statusLabel = (status: string) => {
  const labels: Record<string, string> = {
    paid: "Pago",
    pending: "Pendente",
    failed: "Falhou",
    refunded: "Reembolsado",
    disputed: "Em contestação",
  };

  return labels[status] || status;
};

/* =========================================================
   GRÁFICO DE LINHAS
========================================================= */

function RevenueLineChart({ data }: { data: ChartItem[] }) {
  const height = 250;
  const left = 55;
  const right = 35;
  const top = 45;
  const bottom = 40;

  // Espaçamento maior nos gráficos longos para evitar sobreposição.
  const width = Math.max(720, data.length * 76 + left + right);

  const maxRevenue = Math.max(
    ...data.map((item) => item.revenue),
    100
  );

  const max = maxRevenue * 1.25;

  const points = data.map((item, index) => {
    const x =
      data.length === 1
        ? width / 2
        : left + (index / (data.length - 1)) * (width - left - right);

    const y =
      top +
      (1 - item.revenue / max) * (height - top - bottom);

    return {
      ...item,
      x,
      y,
    };
  });

  const linePath = points
    .map((point, index) =>
      `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`
    )
    .join(" ");

  const formatAxis = (value: number) =>
    new Intl.NumberFormat("pt-BR", {
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(value / 100);

  const formatLabel = (value: number) => {
    if (value === 0) return "R$ 0";

    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
      maximumFractionDigits: 0,
      notation: "compact",
    }).format(value / 100);
  };

  if (!data.length) {
    return (
      <div className="flex h-56 items-center justify-center text-xs text-[#777777]">
        Ainda não há dados para exibir.
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="w-full overflow-x-auto overflow-y-hidden pb-2">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          width={width}
          height={height}
          role="img"
          aria-label="Gráfico de evolução do faturamento"
          className="max-w-none"
        >
          {/* Linhas horizontais e valores do eixo */}
          {[0, 1, 2, 3].map((index) => {
            const y =
              top + (index / 3) * (height - top - bottom);

            const value = max - (index / 3) * max;

            return (
              <g key={index}>
                <line
                  x1={left}
                  y1={y}
                  x2={width - right}
                  y2={y}
                  stroke="#303030"
                  strokeWidth="1"
                  strokeDasharray="3 5"
                />

                <text
                  x={left - 10}
                  y={y + 3}
                  textAnchor="end"
                  fill="#777777"
                  fontSize="10"
                >
                  {formatAxis(value)}
                </text>
              </g>
            );
          })}

          {/* Linha principal */}
          <path
            d={linePath}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Pontos, valores e informações */}
          {points.map((point, index) => {
            const labelY =
              point.y < top + 28
                ? point.y + 22
                : point.y - 14;

            return (
              <g key={`${point.label}-${index}`}>
                <title>
                  {point.label}: {money(point.revenue)} ·{" "}
                  {point.orders} pedido(s)
                </title>

                {/* Área maior para facilitar interação */}
                <circle
                  cx={point.x}
                  cy={point.y}
                  r="13"
                  fill="transparent"
                />

                {/* Ponto */}
                <circle
                  cx={point.x}
                  cy={point.y}
                  r="3.5"
                  fill="#141414"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />

                {/* Valor acima do ponto */}
                <text
                  x={point.x}
                  y={labelY}
                  textAnchor="middle"
                  fill="#E5E5E5"
                  fontSize={data.length > 12 ? "9" : "11"}
                  fontWeight="500"
                >
                  {formatLabel(point.revenue)}
                </text>

                {/* Destaque ao passar o mouse */}
                <circle
                  cx={point.x}
                  cy={point.y}
                  r="7"
                  fill="#FFFFFF"
                  opacity="0"
                  className="transition-opacity hover:opacity-20"
                />
              </g>
            );
          })}

          {/* Datas no eixo inferior */}
          {points.map((point, index) => (
            <text
              key={`date-${index}`}
              x={point.x}
              y={height - 10}
              textAnchor="middle"
              fill="#777777"
              fontSize="10"
            >
              {point.label}
            </text>
          ))}
        </svg>
      </div>

      <div className="mt-3 flex items-center gap-2 text-[10px] text-[#777777]">
        <span className="h-1.5 w-1.5 rounded-full bg-white" />
        Faturamento confirmado
        {data.length > 12 && (
          <span className="ml-auto text-[#666666]">
            Deslize para visualizar o período
          </span>
        )}
      </div>
    </div>
  );
}

/* =========================================================
   DASHBOARD
========================================================= */

export default function AdminDashboard({
  totalOrders,
  revenue,
  pendingOrders,
  paidOrders,
  stock,
  minimumStock,
  recentOrders,
  orders,
  onOpenOrders,
  onOpenInventory,
}: Props) {
  const [period, setPeriod] = useState<Period>("all");
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [calendarDate, setCalendarDate] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const allOrders = orders ?? recentOrders;
  const now = new Date();

  /* FILTRO DE PERÍODO */

  const filteredOrders = useMemo(() => {
    if (period === "all") return allOrders;

    const start = new Date();
    start.setDate(start.getDate() - (Number(period) - 1));
    start.setHours(0, 0, 0, 0);

    return allOrders.filter(
      (order) => new Date(order.created_at) >= start
    );
  }, [allOrders, period]);

  const paid = filteredOrders.filter(
    (order) => order.payment_status === "paid"
  );

  const pending = filteredOrders.filter(
    (order) => order.payment_status === "pending"
  );

  const totalRevenue = paid.reduce(
    (sum, order) => sum + order.total,
    0
  );

  const booksSold = paid.reduce(
    (sum, order) => sum + order.quantity,
    0
  );

  const averageTicket = paid.length
    ? totalRevenue / paid.length
    : 0;

  const displayedOrders =
    orders !== undefined ? filteredOrders.length : totalOrders;

  const displayedRevenue =
    orders !== undefined ? totalRevenue : revenue;

  const displayedPaid =
    orders !== undefined ? paid.length : paidOrders;

  const displayedPending =
    orders !== undefined ? pending.length : pendingOrders;

  /* LOTE INICIAL */

  const totalBooksSold = allOrders
    .filter((order) => order.payment_status === "paid")
    .reduce((sum, order) => sum + order.quantity, 0);

  const batchRemaining = Math.max(TARGET - totalBooksSold, 0);

  const batchProgress = Math.min(
    (totalBooksSold / TARGET) * 100,
    100
  );

  /* DADOS DO GRÁFICO */

  const chartData = useMemo<ChartItem[]>(() => {
    const days = period === "7" ? 7 : period === "30" ? 30 : 0;

    if (period === "all") {
      const months = new Map<
        string,
        ChartItem
      >();

      [...allOrders]
        .sort(
          (a, b) =>
            new Date(a.created_at).getTime() -
            new Date(b.created_at).getTime()
        )
        .forEach((order) => {
          const date = new Date(order.created_at);
          const key = `${date.getFullYear()}-${date.getMonth()}`;

          if (!months.has(key)) {
            months.set(key, {
              label: date.toLocaleDateString("pt-BR", {
                month: "short",
              }).replace(".", ""),
              revenue: 0,
              orders: 0,
            });
          }

          const group = months.get(key)!;
          group.orders += 1;

          if (order.payment_status === "paid") {
            group.revenue += order.total;
          }
        });

      return Array.from(months.values()).slice(-6);
    }

    return Array.from({ length: days }, (_, index) => {
      const date = new Date();

      date.setDate(date.getDate() - (days - 1 - index));
      date.setHours(0, 0, 0, 0);

      const nextDate = new Date(date);
      nextDate.setDate(nextDate.getDate() + 1);

      const dayOrders = allOrders.filter((order) => {
        const orderDate = new Date(order.created_at);
        return orderDate >= date && orderDate < nextDate;
      });

      return {
        label:
          period === "7"
            ? date.toLocaleDateString("pt-BR", {
                weekday: "short",
              }).replace(".", "")
            : String(date.getDate()).padStart(2, "0"),

        revenue: dayOrders
          .filter((order) => order.payment_status === "paid")
          .reduce((sum, order) => sum + order.total, 0),

        orders: dayOrders.length,
      };
    });
  }, [allOrders, period]);

  /* PEDIDOS RECENTES */

  const latestOrders = [...recentOrders]
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() -
        new Date(a.created_at).getTime()
    )
    .slice(0, 5);

  /* ESTOQUE */

  const lowStock =
    stock !== null &&
    stock !== undefined &&
    stock <= minimumStock;

  /* CALENDÁRIO */

  const calendarCells = useMemo(() => {
    const year = calendarDate.getFullYear();
    const month = calendarDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    return [
      ...Array(firstDay).fill(null),
      ...Array.from(
        { length: daysInMonth },
        (_, index) => index + 1
      ),
    ];
  }, [calendarDate]);

  const ordersByDay = useMemo(() => {
    const map = new Map<string, number>();

    allOrders.forEach((order) => {
      const key = dateKey(new Date(order.created_at));
      map.set(key, (map.get(key) || 0) + 1);
    });

    return map;
  }, [allOrders]);

  const selectedDayOrders = selectedDay
    ? allOrders.filter(
        (order) =>
          dateKey(new Date(order.created_at)) === selectedDay
      )
    : [];

  /* CARDS */

  const cards = [
    {
      label: "Faturamento",
      value: money(displayedRevenue),
      detail: `${displayedPaid} pedidos pagos`,
      icon: Wallet,
    },
    {
      label: "Pedidos",
      value: displayedOrders.toLocaleString("pt-BR"),
      detail: `${displayedPending} pendentes`,
      icon: ShoppingBag,
    },
    {
      label: "Livros vendidos",
      value:
        orders !== undefined
          ? booksSold.toLocaleString("pt-BR")
          : "—",
      detail: "Unidades confirmadas",
      icon: BookOpen,
    },
    {
      label: "Ticket médio",
      value:
        orders !== undefined
          ? money(averageTicket)
          : paidOrders > 0
            ? money(revenue / paidOrders)
            : money(0),
      detail: "Por pedido pago",
      icon: CircleDollarSign,
    },
  ];

  return (
    <div className="space-y-6 pb-8 text-white">
      <style>{`
        @keyframes dashboardFade {
          from {
            opacity: 0;
            transform: translateY(5px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .dashboard-fade {
          animation: dashboardFade .3s ease both;
        }

        .dashboard-card {
          transition:
            background .2s ease,
            border-color .2s ease;
        }

        .dashboard-card:hover {
          background: #191919;
          border-color: #393939;
        }

        @media (prefers-reduced-motion: reduce) {
          .dashboard-fade {
            animation: none;
          }

          .dashboard-card {
            transition: none;
          }
        }
      `}</style>

      {/* CABEÇALHO */}

      <header className="relative z-[100] flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="mb-2 text-[10px] font-medium uppercase tracking-[0.22em] text-[#777777]">
            INTIMUS / ADMINISTRAÇÃO
          </p>

          <h1 className="text-2xl font-medium tracking-tight text-white sm:text-3xl">
            Visão geral
          </h1>

          <p className="mt-1.5 text-sm text-[#858585]">
            Acompanhe o desempenho da sua loja.
          </p>
        </div>

        {/* CALENDÁRIO */}

        <div className="relative z-[100] flex items-center gap-3 self-start sm:self-auto">
          <span className="text-xs text-[#858585]">
            {now.toLocaleDateString("pt-BR", {
              day: "2-digit",
              month: "long",
              year: "numeric",
            })}
          </span>

          <button
            type="button"
            onClick={() => setCalendarOpen(!calendarOpen)}
            aria-label="Abrir calendário"
            aria-expanded={calendarOpen}
            className={`rounded-lg border p-2.5 transition ${
              calendarOpen
                ? "border-white/30 bg-white/10 text-white"
                : "border-white/10 text-[#999999] hover:border-white/30 hover:text-white"
            }`}
          >
            <CalendarDays size={16} strokeWidth={1.6} />
          </button>

          {calendarOpen && (
            <div className="dashboard-fade absolute right-0 top-12 z-[9999] w-[290px] rounded-xl border border-white/10 bg-[#171717] p-4 shadow-2xl shadow-black/80">
              <div className="mb-4 flex items-center justify-between">
                <span className="text-sm font-medium capitalize text-white">
                  {calendarDate.toLocaleDateString("pt-BR", {
                    month: "long",
                    year: "numeric",
                  })}
                </span>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setCalendarDate(
                        new Date(
                          calendarDate.getFullYear(),
                          calendarDate.getMonth() - 1,
                          1
                        )
                      )
                    }
                    className="rounded-md p-1.5 text-[#999999] hover:bg-white/10 hover:text-white"
                    aria-label="Mês anterior"
                  >
                    <ChevronLeft size={16} />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setCalendarDate(
                        new Date(
                          calendarDate.getFullYear(),
                          calendarDate.getMonth() + 1,
                          1
                        )
                      )
                    }
                    className="rounded-md p-1.5 text-[#999999] hover:bg-white/10 hover:text-white"
                    aria-label="Próximo mês"
                  >
                    <ChevronRight size={16} />
                  </button>

                  <button
                    type="button"
                    onClick={() => setCalendarOpen(false)}
                    className="ml-1 rounded-md p-1.5 text-[#777777] hover:bg-white/10 hover:text-white"
                    aria-label="Fechar calendário"
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1 text-center">
                {["D", "S", "T", "Q", "Q", "S", "S"].map(
                  (day, index) => (
                    <div
                      key={`${day}-${index}`}
                      className="py-2 text-[10px] text-[#666666]"
                    >
                      {day}
                    </div>
                  )
                )}

                {calendarCells.map((day, index) => {
                  if (!day) {
                    return <div key={`empty-${index}`} />;
                  }

                  const date = new Date(
                    calendarDate.getFullYear(),
                    calendarDate.getMonth(),
                    day
                  );

                  const key = dateKey(date);
                  const count = ordersByDay.get(key) || 0;
                  const today = key === dateKey(new Date());
                  const selected = selectedDay === key;

                  return (
                    <button
                      type="button"
                      key={key}
                      onClick={() =>
                        setSelectedDay(selected ? null : key)
                      }
                      className={`relative flex h-8 items-center justify-center rounded-md text-xs transition ${
                        selected
                          ? "bg-white text-black"
                          : today
                            ? "border border-white/50 text-white"
                            : "text-[#BDBDBD] hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      {day}

                      {count > 0 && (
                        <span
                          className={`absolute bottom-1 h-1 w-1 rounded-full ${
                            selected ? "bg-black" : "bg-white"
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 border-t border-white/10 pt-3">
                {selectedDay ? (
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs text-white">
                        {new Date(
                          `${selectedDay}T12:00:00`
                        ).toLocaleDateString("pt-BR", {
                          day: "2-digit",
                          month: "long",
                        })}
                      </p>

                      <p className="mt-1 text-[11px] text-[#858585]">
                        {selectedDayOrders.length} pedido(s) registrado(s)
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={onOpenOrders}
                      className="text-[11px] text-white underline underline-offset-4 hover:text-[#AAAAAA]"
                    >
                      Ver pedidos
                    </button>
                  </div>
                ) : (
                  <p className="text-[10px] text-[#777777]">
                    Os pontos indicam dias com pedidos.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </header>

      {/* INDICADORES */}

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card, index) => {
          const Icon = card.icon;

          return (
            <div
              key={card.label}
              className="dashboard-card dashboard-fade rounded-xl border border-white/[0.08] bg-[#141414] p-5"
              style={{ animationDelay: `${index * 45}ms` }}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#888888]">
                  {card.label}
                </span>

                <Icon
                  size={16}
                  strokeWidth={1.5}
                  className="text-[#858585]"
                />
              </div>

              <p className="mt-5 text-2xl font-medium tracking-tight text-white">
                {card.value}
              </p>

              <p className="mt-1.5 text-[11px] text-[#777777]">
                {card.detail}
              </p>
            </div>
          );
        })}
      </section>

      {/* PRIMEIRO LOTE */}

      <section className="dashboard-fade rounded-xl border border-white/[0.08] bg-[#141414] px-5 py-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#888888]">
              Primeiro lote · Intimus
            </p>

            <p className="mt-2 text-sm text-white">
              {totalBooksSold} de {TARGET} exemplares vendidos
            </p>
          </div>

          <p className="text-xs text-[#AAAAAA]">
            {batchRemaining} restantes
          </p>
        </div>

        <div className="mt-5 h-[3px] overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-white transition-all duration-500"
            style={{ width: `${batchProgress}%` }}
          />
        </div>

        <p className="mt-2 text-right text-[10px] text-[#777777]">
          {batchProgress.toFixed(0)}% do lote
        </p>
      </section>

      {/* FATURAMENTO E GRÁFICO DE LINHAS */}

      <section className="dashboard-fade rounded-xl border border-white/[0.08] bg-[#141414]">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] px-5 py-5">
          <div>
            <h2 className="text-sm font-medium text-white">
              Faturamento
            </h2>

            <p className="mt-1 text-[11px] text-[#777777]">
              Evolução das vendas confirmadas
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#101010] p-1">
            {[
              { value: "7", label: "7 dias" },
              { value: "30", label: "30 dias" },
              { value: "all", label: "Tudo" },
            ].map((option) => (
              <button
                type="button"
                key={option.value}
                onClick={() => setPeriod(option.value as Period)}
                className={`rounded-md px-3 py-1.5 text-[10px] transition ${
                  period === option.value
                    ? "bg-white text-black"
                    : "text-[#858585] hover:text-white"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-4 px-5 py-5">
          <div>
            <p className="text-[11px] text-[#777777]">
              Total no período
            </p>

            <p className="mt-1 text-2xl font-medium tracking-tight text-white">
              {money(displayedRevenue)}
            </p>
          </div>

          <p className="text-xs text-[#858585]">
            {displayedPaid} pagos · {displayedPending} pendentes
          </p>
        </div>

        <div className="px-5 pb-5">
          <RevenueLineChart data={chartData} />
        </div>
      </section>

      {/* PEDIDOS E ESTOQUE */}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {/* PEDIDOS RECENTES */}

        <section className="dashboard-fade rounded-xl border border-white/[0.08] bg-[#141414]">
          <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-5">
            <div>
              <h2 className="text-sm font-medium text-white">
                Pedidos recentes
              </h2>

              <p className="mt-1 text-[11px] text-[#777777]">
                Últimas movimentações
              </p>
            </div>

            <button
              type="button"
              onClick={onOpenOrders}
              className="text-xs text-[#AAAAAA] transition hover:text-white"
            >
              Ver todos <ArrowUpRight size={13} className="inline" />
            </button>
          </div>

          {latestOrders.length === 0 ? (
            <p className="p-6 text-center text-xs text-[#777777]">
              Nenhum pedido registrado.
            </p>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {latestOrders.map((order) => (
                <div
                  key={order.id}
                  className="flex items-center justify-between gap-3 px-5 py-4"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs text-white">
                      {order.customer_name}
                    </p>

                    <p className="mt-1 text-[10px] text-[#777777]">
                      {order.quantity} livro(s) ·{" "}
                      {new Date(order.created_at).toLocaleDateString("pt-BR")}
                    </p>
                  </div>

                  <div className="shrink-0 text-right">
                    <p className="text-xs text-white">
                      {money(order.total)}
                    </p>

                    <p
                      className={`mt-1 text-[10px] ${
                        order.payment_status === "paid"
                          ? "text-[#D0D0D0]"
                          : "text-[#777777]"
                      }`}
                    >
                      {statusLabel(order.payment_status)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* ESTOQUE */}

        <section className="dashboard-fade rounded-xl border border-white/[0.08] bg-[#141414] p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-medium text-white">
                Estoque
              </h2>

              <p className="mt-1 text-[11px] text-[#777777]">
                Livro Intimus
              </p>
            </div>

            <Package
              size={17}
              strokeWidth={1.5}
              className="text-[#888888]"
            />
          </div>

          {stock === null || stock === undefined ? (
            <div className="mt-6">
              <p className="text-sm text-white">
                Estoque não configurado
              </p>

              <p className="mt-1 text-xs text-[#777777]">
                Configure a quantidade quando receber os livros.
              </p>
            </div>
          ) : (
            <div className="mt-6">
              <div className="flex items-end justify-between">
                <p className="text-3xl font-medium text-white">
                  {stock}
                  <span className="ml-2 text-xs font-normal text-[#777777]">
                    unidades
                  </span>
                </p>

                <span className="text-[10px] text-[#888888]">
                  Mínimo: {minimumStock}
                </span>
              </div>

              <div className="mt-4 h-[3px] overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-white"
                  style={{
                    width: `${Math.min(
                      100,
                      (stock / Math.max(minimumStock * 3, 1)) * 100
                    )}%`,
                  }}
                />
              </div>

              <p className="mt-2 text-[10px] text-[#858585]">
                {lowStock
                  ? "Atenção: estoque no nível mínimo ou abaixo."
                  : "Estoque dentro do nível esperado."}
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={onOpenInventory}
            className="mt-6 flex w-full items-center justify-between border-t border-white/[0.08] pt-4 text-xs text-[#AAAAAA] transition hover:text-white"
          >
            Gerenciar estoque
            <ArrowUpRight size={14} />
          </button>
        </section>
      </div>
    </div>
  );
}
