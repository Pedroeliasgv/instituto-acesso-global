
import { useState } from "react";
import { ArrowLeft, Download, Search } from "lucide-react";

export type AdminOrder = {
  id: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string | null;
  customer_cpf: string | null;
  zip_code: string | null;
  street: string | null;
  number: string | null;
  complement: string | null;
  neighborhood: string | null;
  city: string | null;
  state: string | null;
  quantity: number;
  unit_price: number;
  shipping_price: number;
  total: number;
  payment_status: string;
  payment_method: string | null;
  shipping_service_id: string | null;
  shipping_service_name: string | null;
  shipping_status: string;
  tracking_code: string | null;
  tracking_url: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
  asaas_payment_id: string | null;
  created_at: string;
};

type Props = {
  orders: AdminOrder[];
  onSaveShipping: (order: AdminOrder) => Promise<void>;
  onExport: (orders: AdminOrder[]) => void;
};

export default function AdminOrders({
  orders,
  onSaveShipping,
  onExport,
}: Props) {
  const [search, setSearch] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [shippingFilter, setShippingFilter] = useState("all");
  const [selected, setSelected] = useState<AdminOrder | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const money = (value: number) =>
    (value / 100).toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    });

  const date = (value: string) =>
    new Date(value).toLocaleString("pt-BR");

  const filtered = orders.filter((order) => {
    const term = search.toLowerCase().trim();

    const matchesSearch =
      !term ||
      order.customer_name.toLowerCase().includes(term) ||
      order.customer_email.toLowerCase().includes(term) ||
      order.id.toLowerCase().includes(term);

    return (
      matchesSearch &&
      (paymentFilter === "all" || order.payment_status === paymentFilter) &&
      (shippingFilter === "all" || order.shipping_status === shippingFilter)
    );
  });

  const paymentLabel = (status: string) => {
    const labels: Record<string, string> = {
      paid: "Pago",
      pending: "Pendente",
      failed: "Falhou",
      refunded: "Reembolsado",
    disputed: "Em contestação",
    };
    return labels[status] || status;
  };

  const shippingLabel = (status: string) => {
    const labels: Record<string, string> = {
      pending: "Aguardando envio",
      shipped: "Enviado",
      delivered: "Entregue",
    };
    return labels[status] || status;
  };

  async function save() {
    if (!selected) return;

    setSaving(true);
    setMessage("");
    setError("");

    try {
      await onSaveShipping(selected);
      setMessage("Informações de envio salvas.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Não foi possível salvar."
      );
    } finally {
      setSaving(false);
    }
  }

  if (selected) {
    const update = (values: Partial<AdminOrder>) =>
      setSelected({ ...selected, ...values });

    return (
      <div className="space-y-7">
        <button
          onClick={() => {
            setSelected(null);
            setMessage("");
            setError("");
          }}
          className="flex items-center gap-2 text-sm text-white/50 hover:text-white"
        >
          <ArrowLeft size={17} /> Voltar aos pedidos
        </button>

        <div>
          <h2 className="text-3xl">{selected.customer_name}</h2>
          <p className="text-xs text-white/40 mt-2 break-all">
            Pedido #{selected.id}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <section className="border border-white/10 p-6">
            <h3 className="text-lg mb-4">Comprador</h3>
            <Info label="Nome" value={selected.customer_name} />
            <Info label="E-mail" value={selected.customer_email} />
            <Info label="Telefone" value={selected.customer_phone} />
            <Info label="CPF" value={selected.customer_cpf} />
          </section>

          <section className="border border-white/10 p-6">
            <h3 className="text-lg mb-4">Entrega</h3>
            <Info label="CEP" value={selected.zip_code} />
            <Info label="Rua" value={selected.street} />
            <Info label="Número" value={selected.number} />
            <Info label="Complemento" value={selected.complement} />
            <Info label="Bairro" value={selected.neighborhood} />
            <Info label="Cidade" value={selected.city} />
            <Info label="Estado" value={selected.state} />
          </section>

          <section className="border border-white/10 p-6">
            <h3 className="text-lg mb-4">Resumo do pedido</h3>
            <Info label="Produto" value="Livro Intimus" />
            <Info label="Quantidade" value={selected.quantity} />
            <Info label="Valor unitário" value={money(selected.unit_price)} />
            <Info
              label="Frete"
              value={money(selected.shipping_price)}
            />
            <Info label="Total" value={money(selected.total)} />
            <Info
              label="Pagamento"
              value={paymentLabel(selected.payment_status)}
            />
            <Info label="Método" value={selected.payment_method} />
            <Info label="Data" value={date(selected.created_at)} />
            <Info label="Cobrança Asaas" value={selected.asaas_payment_id} />
          </section>

          <section className="border border-white/10 p-6">
            <h3 className="text-lg mb-4">Informações de envio</h3>

            <Info
              label="Transportadora"
              value={selected.shipping_service_name}
            />

            <label className="block text-sm text-white/50 mb-2 mt-5">
              Status do envio
            </label>
            <select
              value={selected.shipping_status || "pending"}
              onChange={(e) => update({ shipping_status: e.target.value })}
              className="w-full bg-[#151515] border border-white/15 p-3 text-sm"
            >
              <option value="pending">Aguardando envio</option>
              <option value="shipped">Enviado</option>
              <option value="delivered">Entregue</option>
            </select>

            <label className="block text-sm text-white/50 mb-2 mt-4">
              Código de rastreamento
            </label>
            <input
              value={selected.tracking_code || ""}
              onChange={(e) => update({ tracking_code: e.target.value })}
              placeholder="Código de rastreamento"
              className="w-full bg-[#151515] border border-white/15 p-3 text-sm"
            />

            <label className="block text-sm text-white/50 mb-2 mt-4">
              Link de rastreamento
            </label>
            <input
              value={selected.tracking_url || ""}
              onChange={(e) => update({ tracking_url: e.target.value })}
              placeholder="https://..."
              className="w-full bg-[#151515] border border-white/15 p-3 text-sm"
            />

            {message && (
              <p className="text-sm text-green-400 mt-4">{message}</p>
            )}
            {error && (
              <p className="text-sm text-red-400 mt-4">{error}</p>
            )}

            <button
              onClick={save}
              disabled={saving}
              className="mt-5 bg-white text-black px-6 py-3 text-sm disabled:opacity-50"
            >
              {saving ? "Salvando..." : "Salvar informações"}
            </button>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h2 className="text-3xl">Pedidos</h2>
          <p className="text-sm text-white/40 mt-2">
            Gerencie compras, pagamentos e entregas.
          </p>
        </div>

        <button
          onClick={() => onExport(filtered)}
          disabled={filtered.length === 0}
          className="flex items-center gap-2 border border-white/15 px-4 py-3 text-sm hover:bg-white/5 disabled:opacity-40"
        >
          <Download size={16} /> Exportar CSV
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="relative">
          <Search size={17} className="absolute left-3 top-3.5 text-white/35" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cliente ou pedido"
            className="w-full bg-[#151515] border border-white/15 pl-10 pr-4 py-3 text-sm"
          />
        </div>

        <select
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value)}
          className="bg-[#151515] border border-white/15 px-4 py-3 text-sm"
        >
          <option value="all">Todos os pagamentos</option>
          <option value="paid">Pago</option>
          <option value="pending">Pendente</option>
          <option value="failed">Falhou</option>
          <option value="refunded">Reembolsado</option>
        </select>

        <select
          value={shippingFilter}
          onChange={(e) => setShippingFilter(e.target.value)}
          className="bg-[#151515] border border-white/15 px-4 py-3 text-sm"
        >
          <option value="all">Todos os envios</option>
          <option value="pending">Aguardando envio</option>
          <option value="shipped">Enviado</option>
          <option value="delivered">Entregue</option>
        </select>
      </div>

      <p className="text-xs text-white/40">
        {filtered.length} de {orders.length} pedidos
      </p>

      <div className="border border-white/10 overflow-x-auto">
        <table className="w-full text-sm text-left min-w-[750px]">
          <thead className="bg-white/5 text-white/45">
            <tr>
              <th className="p-4">Cliente</th>
              <th className="p-4">Data</th>
              <th className="p-4">Quantidade</th>
              <th className="p-4">Total</th>
              <th className="p-4">Pagamento</th>
              <th className="p-4">Envio</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((order) => (
              <tr
                key={order.id}
                onClick={() => setSelected(order)}
                className="border-t border-white/10 hover:bg-white/5 cursor-pointer"
              >
                <td className="p-4">
                  <p>{order.customer_name}</p>
                  <p className="text-xs text-white/40 mt-1">
                    {order.customer_email}
                  </p>
                </td>
                <td className="p-4 text-white/50">
                  {date(order.created_at)}
                </td>
                <td className="p-4">{order.quantity}</td>
                <td className="p-4">{money(order.total)}</td>
                <td className="p-4">{paymentLabel(order.payment_status)}</td>
                <td className="p-4">{shippingLabel(order.shipping_status)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {filtered.length === 0 && (
          <p className="p-8 text-center text-sm text-white/40">
            Nenhum pedido encontrado.
          </p>
        )}
      </div>
    </div>
  );
}

function Info({
  label,
  value,
}: {
  label: string;
  value: string | number | null;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:justify-between gap-1 py-3 border-b border-white/10">
      <span className="text-sm text-white/40">{label}</span>
      <span className="text-sm break-all sm:text-right">
        {value === null || value === "" ? "Não informado" : value}
      </span>
    </div>
  );
}
