
import { useState } from "react";
import {
  CircleDollarSign,
  BookOpen,
  Package,
  TrendingUp,
} from "lucide-react";
import type { AdminOrder } from "./AdminOrders";

type Props = {
  orders: AdminOrder[];
};

export default function AdminReports({ orders }: Props) {
  const [period, setPeriod] = useState("7");

  const paid = orders.filter((order) => order.payment_status === "paid");
  const now = new Date();
  const start = new Date();

  if (period === "7") start.setDate(now.getDate() - 6);
  else if (period === "30") start.setDate(now.getDate() - 29);
  else start.setFullYear(2000);

  start.setHours(0, 0, 0, 0);

  const reportOrders = paid.filter((order) => {
    const date = new Date(order.created_at);
    return date >= start && date <= now;
  });

  const revenue = reportOrders.reduce((sum, order) => sum + order.total, 0);
  const books = reportOrders.reduce((sum, order) => sum + order.quantity, 0);
  const average = reportOrders.length ? revenue / reportOrders.length : 0;

  const money = (value: number) =>
    (value / 100).toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    });

  const daily = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - index));
    date.setHours(0, 0, 0, 0);

    const next = new Date(date);
    next.setDate(next.getDate() + 1);

    const total = paid
      .filter((order) => {
        const orderDate = new Date(order.created_at);
        return orderDate >= date && orderDate < next;
      })
      .reduce((sum, order) => sum + order.total, 0);

    return {
      label: date.toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
      }),
      total,
    };
  });

  const max = Math.max(...daily.map((day) => day.total), 1);

  const cards = [
    { label: "Faturamento", value: money(revenue), icon: CircleDollarSign },
    { label: "Livros vendidos", value: books, icon: BookOpen },
    { label: "Pedidos pagos", value: reportOrders.length, icon: Package },
    { label: "Ticket médio", value: money(average), icon: TrendingUp },
  ];

  return (
    <div className="space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h2 className="text-3xl">Relatórios</h2>
          <p className="text-sm text-white/40 mt-2">
            Acompanhe o desempenho comercial do Intimus.
          </p>
        </div>

        <select
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
          className="bg-[#151515] border border-white/15 px-4 py-3 text-sm"
        >
          <option value="7">Últimos 7 dias</option>
          <option value="30">Últimos 30 dias</option>
          <option value="all">Todo o período</option>
        </select>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;

          return (
            <div key={card.label} className="border border-white/10 p-5">
              <div className="flex items-center justify-between text-white/45">
                <span className="text-sm">{card.label}</span>
                <Icon size={19} />
              </div>
              <p className="text-2xl mt-5">{card.value}</p>
            </div>
          );
        })}
      </section>

      <section className="border border-white/10 p-6">
        <h3 className="text-lg">Evolução das vendas</h3>
        <p className="text-xs text-white/40 mt-1 mb-8">
          Faturamento diário dos últimos 7 dias
        </p>

        <div className="flex items-end gap-3 sm:gap-6 h-56">
          {daily.map((day) => {
            const height = day.total
              ? Math.max((day.total / max) * 100, 4)
              : 0;

            return (
              <div
                key={day.label}
                className="flex-1 h-full flex flex-col justify-end items-center gap-3"
              >
                <span className="text-[10px] text-white/45">
                  {day.total ? money(day.total) : "—"}
                </span>

                <div className="w-full flex-1 flex items-end">
                  <div
                    className="w-full bg-white/70 rounded-t-sm"
                    style={{ height: `${height}%` }}
                  />
                </div>

                <span className="text-xs text-white/45">{day.label}</span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
