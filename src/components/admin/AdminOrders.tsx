import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowUpDown,
  Download,
  Search,
  Trash2,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  FileText,
  X,
} from "lucide-react";

export type AdminOrder = {
  id: string;
  source?: "manual";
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
  onMarkAsPaid: (orderId: string) => Promise<void>;
  onBulkSaveShipping: (ids: string[], status: string) => Promise<void>;
  onBulkDelete: (ids: string[]) => Promise<number>;
  onExport: (orders: AdminOrder[]) => void;
};

type SortOption =
  | "newest"
  | "oldest"
  | "highest"
  | "lowest"
  | "name-asc"
  | "name-desc"
  | "payment"
  | "shipping";

type ExportPeriod =
  | "all"
  | "today"
  | "7"
  | "15"
  | "30"
  | "90"
  | "custom";

type ExportFormat = "csv" | "pdf";

type ExportFilters = {
  period: ExportPeriod;
  startDate: string;
  endDate: string;
  payment: string;
  shipping: string;
  tracking: string;
};

const initialExportFilters: ExportFilters = {
  period: "all",
  startDate: "",
  endDate: "",
  payment: "all",
  shipping: "all",
  tracking: "all",
};

export default function AdminOrders({
  orders,
  onSaveShipping,
  onMarkAsPaid,
  onBulkSaveShipping,
  onBulkDelete,
  onExport,
}: Props) {
  const [search, setSearch] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [shippingFilter, setShippingFilter] = useState("all");
  const [sortBy, setSortBy] = useState<SortOption>("newest");

  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  const [selected, setSelected] = useState<AdminOrder | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [saving, setSaving] = useState(false);
  const [markingAsPaid, setMarkingAsPaid] = useState(false);
  const [bulkSaving, setBulkSaving] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  const [bulkStatus, setBulkStatus] = useState("shipped");

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // EXPORTAÇÃO
  const [exportOpen, setExportOpen] = useState(false);
  const [exportSource, setExportSource] = useState<AdminOrder[]>([]);
  const [exportFilters, setExportFilters] =
    useState<ExportFilters>(initialExportFilters);
  const [exportFormat, setExportFormat] =
    useState<ExportFormat>("csv");

  const money = (value: number) =>
    (value / 100).toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    });

  const date = (value: string) =>
    new Date(value).toLocaleString("pt-BR");

  const isManual = (order: AdminOrder) =>
    order.source === "manual";

  const filtered = useMemo(() => {
    const term = search.toLowerCase().trim();

    const result = orders.filter((order) => {
      const matchesSearch =
        !term ||
        order.customer_name.toLowerCase().includes(term) ||
        order.customer_email.toLowerCase().includes(term) ||
        order.id.toLowerCase().includes(term);

      return (
        matchesSearch &&
        (paymentFilter === "all" ||
          order.payment_status === paymentFilter) &&
        (shippingFilter === "all" ||
          order.shipping_status === shippingFilter)
      );
    });

    const paymentOrder: Record<string, number> = {
      paid: 1,
      pending: 2,
      manual: 3,
      failed: 4,
      refunded: 5,
      disputed: 6,
    };

    const shippingOrder: Record<string, number> = {
      pending: 1,
      shipped: 2,
      delivered: 3,
    };

    return [...result].sort((a, b) => {
      switch (sortBy) {
        case "oldest":
          return (
            new Date(a.created_at).getTime() -
            new Date(b.created_at).getTime()
          );

        case "highest":
          return b.total - a.total;

        case "lowest":
          return a.total - b.total;

        case "name-asc":
          return a.customer_name.localeCompare(
            b.customer_name,
            "pt-BR"
          );

        case "name-desc":
          return b.customer_name.localeCompare(
            a.customer_name,
            "pt-BR"
          );

        case "payment":
          return (
            (paymentOrder[a.payment_status] ?? 99) -
            (paymentOrder[b.payment_status] ?? 99)
          );

        case "shipping":
          return (
            (shippingOrder[a.shipping_status] ?? 99) -
            (shippingOrder[b.shipping_status] ?? 99)
          );

        case "newest":
        default:
          return (
            new Date(b.created_at).getTime() -
            new Date(a.created_at).getTime()
          );
      }
    });
  }, [orders, search, paymentFilter, shippingFilter, sortBy]);

  const pageCount = Math.max(
    1,
    Math.ceil(filtered.length / pageSize)
  );

  const paginated = filtered.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const firstItem =
    filtered.length === 0
      ? 0
      : (currentPage - 1) * pageSize + 1;

  const lastItem = Math.min(
    currentPage * pageSize,
    filtered.length
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [search, paymentFilter, shippingFilter, sortBy, pageSize]);

  useEffect(() => {
    if (currentPage > pageCount) {
      setCurrentPage(pageCount);
    }
  }, [currentPage, pageCount]);

  const allPageSelected =
    paginated.length > 0 &&
    paginated.every((order) => selectedIds.has(order.id));

  const selectedOrders = orders.filter((order) =>
    selectedIds.has(order.id)
  );

  const selectedOnlyPending =
    selectedOrders.length > 0 &&
    selectedOrders.every(
      (order) =>
        !isManual(order) &&
        order.payment_status === "pending"
    );

  function toggleOrder(id: string) {
    setSelectedIds((current) => {
      const next = new Set(current);

      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }

      return next;
    });

    setMessage("");
    setError("");
  }

  function toggleAllFiltered() {
    setSelectedIds((current) => {
      const next = new Set(current);

      if (allPageSelected) {
        paginated.forEach((order) => next.delete(order.id));
      } else {
        paginated.forEach((order) => next.add(order.id));
      }

      return next;
    });

    setMessage("");
    setError("");
  }

  function clearSelection() {
    setSelectedIds(new Set());
    setMessage("");
    setError("");
  }

  const paymentLabel = (status: string) => {
    const labels: Record<string, string> = {
      paid: "Pago",
      pending: "Pendente",
      manual: "Envio manual",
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

      setMessage(
        isManual(selected)
          ? "Código, link e status do envio manual salvos com sucesso."
          : "Informações de envio salvas."
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível salvar."
      );
    } finally {
      setSaving(false);
    }
  }

  async function markSelectedAsPaid() {
    if (
      !selected ||
      isManual(selected) ||
      selected.payment_status !== "pending"
    ) {
      return;
    }

    const confirmed = window.confirm(
      "Confirma que o pagamento deste pedido foi realmente recebido?\n\nUse esta ação somente depois de conferir o recebimento no banco ou no Asaas. Ela altera o status no painel, mas não liquida nem confirma a cobrança no Asaas."
    );

    if (!confirmed) return;

    setMarkingAsPaid(true);
    setMessage("");
    setError("");

    try {
      await onMarkAsPaid(selected.id);
      setSelected((current) =>
        current && current.id === selected.id
          ? { ...current, payment_status: "paid" }
          : current
      );
      setMessage("Pedido marcado como pago.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível atualizar o pagamento."
      );
    } finally {
      setMarkingAsPaid(false);
    }
  }

  async function saveBulkShipping() {
    const ids = Array.from(selectedIds);

    if (ids.length === 0) return;

    const confirmed = window.confirm(
      `Alterar o status de envio de ${ids.length} registro(s)?`
    );

    if (!confirmed) return;

    setBulkSaving(true);
    setMessage("");
    setError("");

    try {
      await onBulkSaveShipping(ids, bulkStatus);

      setSelectedIds(new Set());
      setMessage("Registros atualizados com sucesso.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível atualizar os registros."
      );
    } finally {
      setBulkSaving(false);
    }
  }

  async function deleteBulkOrders() {
    const ids = Array.from(selectedIds);

    if (ids.length === 0) return;

    const nonPending = selectedOrders.filter(
      (order) =>
        isManual(order) ||
        order.payment_status !== "pending"
    );

    if (nonPending.length > 0) {
      setError(
        "Selecione somente pedidos normais pendentes para realizar a exclusão."
      );
      return;
    }

    if (selectedOrders.length !== ids.length) {
      setError(
        "Não foi possível localizar todos os pedidos. Atualize a lista."
      );
      return;
    }

    const confirmed = window.confirm(
      `ATENÇÃO: Você está prestes a excluir ${ids.length} pedido(s) pendente(s) permanentemente do banco de dados.\n\nEssa ação não cancela cobranças ou checkouts no Asaas e não pode ser desfeita.\n\nDeseja continuar?`
    );

    if (!confirmed) return;

    setBulkDeleting(true);
    setMessage("");
    setError("");

    try {
      const deleted = await onBulkDelete(ids);

      setSelectedIds(new Set());
      setMessage(`${deleted} pedido(s) excluído(s) com sucesso.`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível excluir os pedidos."
      );
    } finally {
      setBulkDeleting(false);
    }
  }

  // ABRE A JANELA DE EXPORTAÇÃO
  function openExport(source: AdminOrder[]) {
    setExportSource(source);
    setExportFilters(initialExportFilters);
    setExportFormat("csv");
    setExportOpen(true);
  }

  function updateExportFilters(values: Partial<ExportFilters>) {
    setExportFilters((current) => ({
      ...current,
      ...values,
    }));
  }

  // APLICA OS FILTROS DA EXPORTAÇÃO
  const exportFiltered = useMemo(() => {
    const now = new Date();

    return exportSource.filter((order) => {
      const orderDate = new Date(order.created_at);

      let matchesPeriod = true;

      if (exportFilters.period === "today") {
        matchesPeriod =
          orderDate.getFullYear() === now.getFullYear() &&
          orderDate.getMonth() === now.getMonth() &&
          orderDate.getDate() === now.getDate();
      }

      if (
        ["7", "15", "30", "90"].includes(exportFilters.period)
      ) {
        const days = Number(exportFilters.period);
        const start = new Date(now);
        start.setDate(start.getDate() - days);
        start.setHours(0, 0, 0, 0);

        matchesPeriod =
          orderDate >= start && orderDate <= now;
      }

      if (exportFilters.period === "custom") {
        if (exportFilters.startDate) {
          const start = new Date(
            `${exportFilters.startDate}T00:00:00`
          );

          if (orderDate < start) matchesPeriod = false;
        }

        if (exportFilters.endDate) {
          const end = new Date(
            `${exportFilters.endDate}T23:59:59.999`
          );

          if (orderDate > end) matchesPeriod = false;
        }
      }

      const matchesPayment =
        exportFilters.payment === "all" ||
        order.payment_status === exportFilters.payment;

      const matchesShipping =
        exportFilters.shipping === "all" ||
        order.shipping_status === exportFilters.shipping;

      const hasTracking = Boolean(order.tracking_code?.trim());

      const matchesTracking =
        exportFilters.tracking === "all" ||
        (exportFilters.tracking === "with" && hasTracking) ||
        (exportFilters.tracking === "without" && !hasTracking);

      return (
        matchesPeriod &&
        matchesPayment &&
        matchesShipping &&
        matchesTracking
      );
    });
  }, [exportSource, exportFilters]);

  // GERA O PDF PELA IMPRESSÃO DO NAVEGADOR
  function exportPdf() {
    if (exportFiltered.length === 0) return;

    const escapeHtml = (value: unknown) =>
      String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");

    const rows = exportFiltered
      .map((order) => {
        const address = [
          order.street,
          order.number,
          order.complement,
          order.neighborhood,
          order.city,
          order.state,
          order.zip_code,
        ]
          .filter(Boolean)
          .join(", ");

        return `
          <tr>
            <td>${escapeHtml(order.customer_name)}</td>
            <td>${escapeHtml(order.customer_phone || "-")}</td>
            <td>${escapeHtml(order.customer_cpf || "-")}</td>
            <td>${escapeHtml(address || "-")}</td>
            <td>${escapeHtml(order.quantity)}</td>
            <td>${escapeHtml(
              isManual(order) ? "Não se aplica" : money(order.total)
            )}</td>
            <td>${escapeHtml(paymentLabel(order.payment_status))}</td>
            <td>${escapeHtml(shippingLabel(order.shipping_status))}</td>
            <td>${escapeHtml(order.tracking_code || "-")}</td>
            <td>${escapeHtml(date(order.created_at))}</td>
          </tr>
        `;
      })
      .join("");

    // Envios manuais não entram no valor financeiro do relatório.
    const total = exportFiltered
      .filter((order) => !isManual(order))
      .reduce((sum, order) => sum + order.total, 0);

    const manualCount = exportFiltered.filter(isManual).length;
    const orderCount = exportFiltered.length - manualCount;

    const printWindow = window.open("", "_blank");

    if (!printWindow) {
      setError(
        "O navegador bloqueou a janela do PDF. Permita pop-ups para este site e tente novamente."
      );
      return;
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html lang="pt-BR">
      <head>
        <meta charset="UTF-8" />
        <title>Relatório de pedidos - Intimus</title>
        <style>
          * { box-sizing: border-box; }
          body {
            font-family: Arial, sans-serif;
            color: #222;
            padding: 24px;
            font-size: 10px;
          }
          h1 { font-size: 21px; margin: 0 0 5px; }
          .subtitle { color: #666; margin-bottom: 20px; }
          .summary {
            display: flex;
            gap: 30px;
            margin-bottom: 18px;
            padding: 12px;
            background: #f3f3f3;
          }
          .summary strong { display: block; font-size: 14px; }
          table {
            width: 100%;
            border-collapse: collapse;
          }
          th, td {
            border: 1px solid #ddd;
            padding: 7px 5px;
            text-align: left;
            vertical-align: top;
            overflow-wrap: anywhere;
          }
          th { background: #eee; }
          tr { page-break-inside: avoid; }
          @page { size: landscape; margin: 12mm; }
          @media print {
            body { padding: 0; }
          }
        </style>
      </head>
      <body>
        <h1>Intimus — Lista de pedidos</h1>
        <p class="subtitle">
          Instituto Acesso Global · Gerado em ${escapeHtml(
            new Date().toLocaleString("pt-BR")
          )}
        </p>

        <div class="summary">
          <div>
            <strong>${orderCount}</strong>
            Pedidos
          </div>
          <div>
            <strong>${manualCount}</strong>
            Envios manuais
          </div>
          <div>
            <strong>${escapeHtml(money(total))}</strong>
            Valor dos pedidos
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th>Cliente</th>
              <th>Telefone</th>
              <th>CPF</th>
              <th>Endereço</th>
              <th>Qtd.</th>
              <th>Total</th>
              <th>Pagamento</th>
              <th>Envio</th>
              <th>Rastreamento</th>
              <th>Data</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>

        <script>
          window.onload = function() {
            window.print();
          };
        </script>
      </body>
      </html>
    `);

    printWindow.document.close();
  }

  function confirmExport() {
    if (exportFiltered.length === 0) return;

    if (exportFormat === "csv") {
      onExport(exportFiltered);
      setExportOpen(false);
      return;
    }

    exportPdf();
  }

  const inputClass =
    "w-full rounded-xl bg-[#171717] border border-white/[0.09] px-4 py-3 text-sm text-white outline-none transition-colors focus:border-white/25 focus:ring-2 focus:ring-white/[0.06] [color-scheme:dark]";

  const selectClass = `${inputClass} cursor-pointer`;

  const buttonClass =
    "rounded-xl border border-white/[0.10] px-4 py-2.5 text-sm text-white/70 hover:bg-white/[0.06] hover:text-white transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed";

  if (selected) {
    const update = (values: Partial<AdminOrder>) =>
      setSelected({ ...selected, ...values });

    const manual = isManual(selected);

    return (
      <div className="space-y-7">
        <button
          onClick={() => {
            setSelected(null);
            setMessage("");
            setError("");
          }}
          className="flex items-center gap-2 text-sm text-white/50 hover:text-white transition-colors"
        >
          <ArrowLeft size={17} />
          Voltar aos pedidos
        </button>

        <div>
          <h2 className="text-3xl font-medium tracking-tight">
            {selected.customer_name}
          </h2>
          <p className="text-xs text-white/40 mt-2 break-all">
            {manual
              ? `Envio manual #${selected.id.replace(/^manual:/, "")}`
              : `Pedido #${selected.id}`}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <section className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-6">
            <h3 className="text-lg font-medium mb-4">Destinatário</h3>
            <Info label="Nome" value={selected.customer_name} />
            <Info label="E-mail" value={selected.customer_email} />
            <Info label="Telefone" value={selected.customer_phone} />
            <Info label="CPF" value={selected.customer_cpf} />
          </section>

          <section className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-6">
            <h3 className="text-lg font-medium mb-4">Entrega</h3>
            <Info label="CEP" value={selected.zip_code} />
            <Info label="Rua" value={selected.street} />
            <Info label="Número" value={selected.number} />
            <Info label="Complemento" value={selected.complement} />
            <Info label="Bairro" value={selected.neighborhood} />
            <Info label="Cidade" value={selected.city} />
            <Info label="Estado" value={selected.state} />
          </section>

          <section className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-6">
            <h3 className="text-lg font-medium mb-4">
              {manual ? "Resumo do envio manual" : "Resumo do pedido"}
            </h3>

            <Info label="Produto" value="Livro Intimus" />
            <Info label="Quantidade" value={selected.quantity} />

            {manual ? (
              <>
                <Info label="Tipo de registro" value="Envio manual" />
                <Info label="Pagamento" value="Não se aplica" />
                <Info label="Valor" value="Não se aplica" />
              </>
            ) : (
              <>
                <Info
                  label="Valor unitário"
                  value={money(selected.unit_price)}
                />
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
                <Info
                  label="Cobrança Asaas"
                  value={selected.asaas_payment_id}
                />
              </>
            )}

            <Info label="Data" value={date(selected.created_at)} />

            {!manual && selected.payment_status === "pending" && (
              <button
                type="button"
                onClick={markSelectedAsPaid}
                disabled={markingAsPaid}
                className="mt-5 w-full rounded-xl bg-emerald-400 px-5 py-3 text-sm font-semibold text-black transition-colors hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {markingAsPaid
                  ? "Atualizando pagamento..."
                  : "Marcar como pago"}
              </button>
            )}

            {!manual && selected.payment_status === "paid" && (
              <p className="mt-5 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.06] px-4 py-3 text-sm text-emerald-300">
                Pagamento marcado como pago.
              </p>
            )}
          </section>

          <section className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-6">
            <h3 className="text-lg font-medium mb-4">
              Informações de envio
            </h3>

            <Info
              label="Transportadora"
              value={selected.shipping_service_name}
            />

            <label className="block text-sm text-white/50 mb-2 mt-5">
              Status do envio
            </label>

            <select
              value={selected.shipping_status || "pending"}
              onChange={(e) =>
                update({ shipping_status: e.target.value })
              }
              className={selectClass}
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
              onChange={(e) =>
                update({ tracking_code: e.target.value })
              }
              placeholder="Ex.: AA123456789BR"
              className={inputClass}
            />

            <label className="block text-sm text-white/50 mb-2 mt-4">
              Link de rastreamento
            </label>

            <input
              type="url"
              value={selected.tracking_url || ""}
              onChange={(e) =>
                update({ tracking_url: e.target.value })
              }
              placeholder="https://..."
              className={inputClass}
            />

            {manual && (
              <p className="mt-4 text-xs leading-relaxed text-white/40">
                Este é um envio manual. O código, o link e o status serão
                salvos diretamente no cadastro do envio, sem gerar
                movimentação de pedido ou alterar os dados financeiros.
                Você pode cadastrar o rastreamento antes de marcar como enviado.
              </p>
            )}

            {message && (
              <p className="text-sm text-green-400 mt-4">{message}</p>
            )}

            {error && (
              <p className="text-sm text-red-400 mt-4">{error}</p>
            )}

            <button
              onClick={save}
              disabled={saving}
              className="mt-5 rounded-xl bg-white text-black px-6 py-3 text-sm font-medium hover:bg-white/90 transition-colors disabled:opacity-50"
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
          <h2 className="text-3xl font-medium tracking-tight">
            Pedidos
          </h2>
          <p className="text-sm text-white/40 mt-2">
            Gerencie compras, pagamentos e entregas.
          </p>
        </div>

        <button
          onClick={() => openExport(filtered)}
          disabled={filtered.length === 0}
          className="flex items-center justify-center gap-2 rounded-xl border border-white/[0.10] px-4 py-3 text-sm text-white/75 hover:bg-white/[0.06] transition-colors disabled:opacity-40"
        >
          <Download size={16} />
          Exportar pedidos
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="relative">
          <Search
            size={17}
            className="absolute left-3 top-3.5 text-white/35"
          />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cliente ou pedido"
            className={`${inputClass} pl-10`}
          />
        </div>

        <select
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value)}
          className={selectClass}
        >
          <option value="all">Todos os pagamentos</option>
          <option value="paid">Pago</option>
          <option value="pending">Pendente</option>
          <option value="manual">Envio manual</option>
          <option value="failed">Falhou</option>
          <option value="refunded">Reembolsado</option>
          <option value="disputed">Em contestação</option>
        </select>

        <select
          value={shippingFilter}
          onChange={(e) => setShippingFilter(e.target.value)}
          className={selectClass}
        >
          <option value="all">Todos os envios</option>
          <option value="pending">Aguardando envio</option>
          <option value="shipped">Enviado</option>
          <option value="delivered">Entregue</option>
        </select>

        <div className="relative">
          <ArrowUpDown
            size={16}
            className="absolute left-3 top-3.5 text-white/35 pointer-events-none"
          />
          <select
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as SortOption)
            }
            aria-label="Ordenar pedidos"
            className={`${selectClass} appearance-none pl-10`}
          >
            <option value="newest">Mais recentes primeiro</option>
            <option value="oldest">Mais antigos primeiro</option>
            <option value="highest">Maior valor</option>
            <option value="lowest">Menor valor</option>
            <option value="name-asc">Cliente: A–Z</option>
            <option value="name-desc">Cliente: Z–A</option>
            <option value="payment">Status do pagamento</option>
            <option value="shipping">Status do envio</option>
          </select>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-white/45">
          <span className="text-white/80 font-medium">
            {filtered.length}
          </span>{" "}
          registros encontrados
        </p>

        <p className="text-xs text-white/35">
          {selectedIds.size > 0
            ? `${selectedIds.size} selecionado(s)`
            : "Selecione registros para ações em lote"}
        </p>
      </div>

      {selectedIds.size > 0 && (
        <div className="flex flex-col gap-4 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5">
          <div>
            <p className="text-sm font-medium">
              {selectedIds.size} registro(s) selecionado(s)
            </p>
            <p className="text-xs text-white/40 mt-1">
              Atualize o envio, exporte ou exclua pedidos pendentes.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <select
              value={bulkStatus}
              onChange={(e) => setBulkStatus(e.target.value)}
              className={`${selectClass} w-auto min-w-[190px]`}
            >
              <option value="pending">Aguardando envio</option>
              <option value="shipped">Enviado</option>
              <option value="delivered">Entregue</option>
            </select>

            <button
              onClick={saveBulkShipping}
              disabled={bulkSaving || bulkDeleting}
              className="rounded-xl bg-white px-4 py-2.5 text-sm font-medium text-black hover:bg-white/90 transition-colors disabled:opacity-50"
            >
              {bulkSaving
                ? "Atualizando..."
                : "Aplicar aos selecionados"}
            </button>

            <button
              onClick={() => openExport(selectedOrders)}
              disabled={bulkSaving || bulkDeleting}
              className={buttonClass}
            >
              <span className="flex items-center gap-2">
                <Download size={15} />
                Exportar selecionados
              </span>
            </button>

            <button
              onClick={deleteBulkOrders}
              disabled={
                bulkDeleting ||
                bulkSaving ||
                !selectedOnlyPending
              }
              className="flex items-center gap-2 rounded-xl border border-red-500/25 px-4 py-2.5 text-sm text-red-400 hover:bg-red-500/[0.07] transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <Trash2 size={15} />
              {bulkDeleting
                ? "Excluindo..."
                : "Excluir pendentes"}
            </button>

            <button
              onClick={clearSelection}
              disabled={bulkDeleting || bulkSaving}
              className={buttonClass}
            >
              Limpar seleção
            </button>
          </div>

          {!selectedOnlyPending && (
            <p className="text-xs text-yellow-400/75">
              A exclusão só fica disponível quando todos os registros
              selecionados são pedidos normais pendentes. Envios manuais
              não podem ser excluídos por esta ação.
            </p>
          )}
        </div>
      )}

      {message && (
        <div className="rounded-xl border border-green-500/15 bg-green-500/[0.04] p-4 text-sm text-green-400">
          {message}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-500/15 bg-red-500/[0.04] p-4 text-sm text-red-400">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.015]">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left min-w-[800px]">
            <thead className="bg-white/[0.025] text-white/45">
              <tr>
                <th className="p-4 w-12">
                  <input
                    type="checkbox"
                    checked={allPageSelected}
                    onChange={toggleAllFiltered}
                    aria-label="Selecionar todos os registros desta página"
                    className="h-4 w-4 cursor-pointer accent-white"
                  />
                </th>
                <th className="p-4 font-medium">Cliente</th>
                <th className="p-4 font-medium">Data</th>
                <th className="p-4 font-medium">Quantidade</th>
                <th className="p-4 font-medium">Total</th>
                <th className="p-4 font-medium">Pagamento</th>
                <th className="p-4 font-medium">Envio</th>
              </tr>
            </thead>

            <tbody>
              {paginated.map((order) => {
                const manual = isManual(order);

                return (
                  <tr
                    key={order.id}
                    onClick={() => {
                      setSelected(order);
                      setMessage("");
                      setError("");
                    }}
                    className="border-t border-white/[0.055] hover:bg-white/[0.035] transition-colors cursor-pointer"
                  >
                    <td
                      className="p-4"
                      onClick={(event) => event.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        checked={selectedIds.has(order.id)}
                        onChange={() => toggleOrder(order.id)}
                        aria-label={`Selecionar registro de ${order.customer_name}`}
                        className="h-4 w-4 cursor-pointer accent-white"
                      />
                    </td>

                    <td className="p-4">
                      <p className="text-white/90 font-medium">
                        {order.customer_name}
                      </p>
                      <p className="text-xs text-white/40 mt-1">
                        {manual
                          ? "Envio manual"
                          : order.customer_email}
                      </p>
                    </td>

                    <td className="p-4 text-white/50 whitespace-nowrap">
                      {date(order.created_at)}
                    </td>

                    <td className="p-4 text-white/70">
                      {order.quantity}
                    </td>

                    <td className="p-4 text-white/90 font-medium whitespace-nowrap">
                      {manual ? "—" : money(order.total)}
                    </td>

                    <td className="p-4">
                      <StatusLabel
                        label={paymentLabel(order.payment_status)}
                        status={order.payment_status}
                      />
                    </td>

                    <td className="p-4">
                      <StatusLabel
                        label={shippingLabel(order.shipping_status)}
                        status={order.shipping_status}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {filtered.length === 0 && (
          <p className="p-12 text-center text-sm text-white/40">
            Nenhum registro encontrado.
          </p>
        )}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm text-white/45">
            Exibir
          </span>

          <select
            value={pageSize}
            onChange={(e) => setPageSize(Number(e.target.value))}
            className={`${selectClass} w-auto`}
          >
            <option value={10}>10</option>
            <option value={25}>25</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </select>

          <span className="text-sm text-white/45">
            {firstItem}–{lastItem} de {filtered.length} registros
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() =>
              setCurrentPage((page) => Math.max(1, page - 1))
            }
            disabled={currentPage === 1}
            aria-label="Página anterior"
            className="flex items-center gap-1 rounded-xl border border-white/10 px-3 py-2 text-sm text-white/70 hover:bg-white/[0.06] transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <ChevronLeft size={16} />
            Anterior
          </button>

          <span className="px-2 text-sm text-white/55 tabular-nums whitespace-nowrap">
            {currentPage} / {pageCount}
          </span>

          <button
            onClick={() =>
              setCurrentPage((page) =>
                Math.min(pageCount, page + 1)
              )
            }
            disabled={currentPage === pageCount}
            aria-label="Próxima página"
            className="flex items-center gap-1 rounded-xl border border-white/10 px-3 py-2 text-sm text-white/70 hover:bg-white/[0.06] transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
          >
            Próxima
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {/* JANELA DE EXPORTAÇÃO */}
      {exportOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setExportOpen(false);
            }
          }}
        >
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-white/10 bg-[#111111] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/[0.08] p-6">
              <div>
                <h3 className="text-xl font-medium">
                  Exportar pedidos
                </h3>
                <p className="mt-1 text-sm text-white/40">
                  Escolha quais registros deseja incluir no arquivo.
                </p>
              </div>

              <button
                onClick={() => setExportOpen(false)}
                aria-label="Fechar exportação"
                className="rounded-lg p-2 text-white/50 hover:bg-white/10 hover:text-white"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-6 p-6">
              <div>
                <label className="mb-2 block text-sm text-white/60">
                  Período dos registros
                </label>

                <select
                  value={exportFilters.period}
                  onChange={(e) =>
                    updateExportFilters({
                      period: e.target.value as ExportPeriod,
                    })
                  }
                  className={selectClass}
                >
                  <option value="all">Todos os períodos</option>
                  <option value="today">Hoje</option>
                  <option value="7">Últimos 7 dias</option>
                  <option value="15">Últimos 15 dias</option>
                  <option value="30">Últimos 30 dias</option>
                  <option value="90">Últimos 90 dias</option>
                  <option value="custom">Período personalizado</option>
                </select>
              </div>

              {exportFilters.period === "custom" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="mb-2 block text-sm text-white/60">
                      Data inicial
                    </label>
                    <input
                      type="date"
                      value={exportFilters.startDate}
                      max={exportFilters.endDate || undefined}
                      onChange={(e) =>
                        updateExportFilters({
                          startDate: e.target.value,
                        })
                      }
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm text-white/60">
                      Data final
                    </label>
                    <input
                      type="date"
                      value={exportFilters.endDate}
                      min={exportFilters.startDate || undefined}
                      onChange={(e) =>
                        updateExportFilters({
                          endDate: e.target.value,
                        })
                      }
                      className={inputClass}
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="mb-2 block text-sm text-white/60">
                    Status do pagamento
                  </label>
                  <select
                    value={exportFilters.payment}
                    onChange={(e) =>
                      updateExportFilters({
                        payment: e.target.value,
                      })
                    }
                    className={selectClass}
                  >
                    <option value="all">Todos</option>
                    <option value="paid">Pago</option>
                    <option value="pending">Pendente</option>
                    <option value="manual">Envio manual</option>
                    <option value="failed">Falhou</option>
                    <option value="refunded">Reembolsado</option>
                    <option value="disputed">Em contestação</option>
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm text-white/60">
                    Status do envio
                  </label>
                  <select
                    value={exportFilters.shipping}
                    onChange={(e) =>
                      updateExportFilters({
                        shipping: e.target.value,
                      })
                    }
                    className={selectClass}
                  >
                    <option value="all">Todos</option>
                    <option value="pending">Aguardando envio</option>
                    <option value="shipped">Enviado</option>
                    <option value="delivered">Entregue</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm text-white/60">
                  Código de rastreamento
                </label>
                <select
                  value={exportFilters.tracking}
                  onChange={(e) =>
                    updateExportFilters({
                      tracking: e.target.value,
                    })
                  }
                  className={selectClass}
                >
                  <option value="all">Todos os registros</option>
                  <option value="with">Somente com rastreamento</option>
                  <option value="without">Somente sem rastreamento</option>
                </select>
              </div>

              <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-4">
                <p className="text-sm text-white/50">
                  Registros que serão exportados
                </p>
                <p className="mt-1 text-3xl font-semibold tabular-nums">
                  {exportFiltered.length}
                </p>
                <p className="mt-1 text-xs text-white/35">
                  {exportSource.length} registro(s) disponíveis antes dos filtros.
                </p>
              </div>

              <div>
                <label className="mb-3 block text-sm text-white/60">
                  Formato do arquivo
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setExportFormat("csv")}
                    className={`flex items-center gap-3 rounded-xl border p-4 text-left transition-colors ${
                      exportFormat === "csv"
                        ? "border-white/50 bg-white/[0.08]"
                        : "border-white/10 bg-white/[0.02] hover:bg-white/[0.05]"
                    }`}
                  >
                    <FileSpreadsheet
                      size={23}
                      className="shrink-0 text-emerald-400"
                    />
                    <span>
                      <span className="block text-sm font-medium">
                        CSV
                      </span>
                      <span className="mt-1 block text-xs text-white/40">
                        Planilhas
                      </span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setExportFormat("pdf")}
                    className={`flex items-center gap-3 rounded-xl border p-4 text-left transition-colors ${
                      exportFormat === "pdf"
                        ? "border-white/50 bg-white/[0.08]"
                        : "border-white/10 bg-white/[0.02] hover:bg-white/[0.05]"
                    }`}
                  >
                    <FileText
                      size={23}
                      className="shrink-0 text-red-400"
                    />
                    <span>
                      <span className="block text-sm font-medium">
                        PDF
                      </span>
                      <span className="mt-1 block text-xs text-white/40">
                        Imprimir ou salvar
                      </span>
                    </span>
                  </button>
                </div>
              </div>

              {exportFiltered.length === 0 && (
                <p className="text-sm text-amber-300">
                  Nenhum registro corresponde aos filtros escolhidos.
                </p>
              )}
            </div>

            <div className="flex flex-col-reverse gap-3 border-t border-white/[0.08] p-6 sm:flex-row sm:justify-end">
              <button
                onClick={() => setExportOpen(false)}
                className={buttonClass}
              >
                Cancelar
              </button>

              <button
                onClick={confirmExport}
                disabled={exportFiltered.length === 0}
                className="flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-black transition-colors hover:bg-white/90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Download size={16} />
                {exportFormat === "csv"
                  ? "Exportar CSV"
                  : "Gerar PDF"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatusLabel({
  label,
  status,
}: {
  label: string;
  status: string;
}) {
  const styles: Record<string, string> = {
    paid: "bg-emerald-400/10 text-emerald-300",
    delivered: "bg-emerald-400/10 text-emerald-300",
    pending: "bg-amber-400/10 text-amber-300",
    shipped: "bg-sky-400/10 text-sky-300",
    failed: "bg-red-400/10 text-red-300",
    refunded: "bg-white/[0.08] text-white/55",
    disputed: "bg-orange-400/10 text-orange-300",
    manual: "bg-white/[0.08] text-white/65",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${
        styles[status] || "bg-white/[0.06] text-white/60"
      }`}
    >
      {label}
    </span>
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
    <div className="flex flex-col sm:flex-row sm:justify-between gap-1 py-3 border-b border-white/[0.07]">
      <span className="text-sm text-white/40">{label}</span>
      <span className="text-sm break-all sm:text-right text-white/85">
        {value === null || value === ""
          ? "Não informado"
          : value}
      </span>
    </div>
  );
}