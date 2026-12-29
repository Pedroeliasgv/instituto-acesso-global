
import { useMemo, useState } from "react";
import { Search, PackageCheck } from "lucide-react";

export type ManualShipmentStatus =
  | "pending"
  | "shipped"
  | "delivered";

export type ManualShipment = {
  id: string;
  recipient_name: string;
  customer_email: string | null;
  customer_phone: string | null;
  customer_cpf: string | null;
  zip_code: string;
  street: string;
  number: string | null;
  complement: string | null;
  neighborhood: string | null;
  city: string;
  state: string;
  quantity: number;
  status: ManualShipmentStatus;
  created_at: string;
};

type Props = {
  shipments: ManualShipment[];
  onUpdateStatus: (
    id: string,
    status: ManualShipmentStatus
  ) => Promise<void>;
};

const statusLabels: Record<ManualShipmentStatus, string> = {
  pending: "Aguardando envio",
  shipped: "Enviado",
  delivered: "Entregue",
};

const statusStyles: Record<ManualShipmentStatus, string> = {
  pending: "border-white/15 bg-white/[0.04] text-white/65",
  shipped: "border-blue-400/20 bg-blue-400/[0.07] text-blue-200",
  delivered: "border-emerald-400/20 bg-emerald-400/[0.07] text-emerald-200",
};

function formatPhone(phone: string | null) {
  if (!phone) return null;

  const digits = phone.replace(/\D/g, "");

  if (digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  }

  if (digits.length === 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }

  return phone;
}

function formatCpf(cpf: string | null) {
  if (!cpf) return null;

  const digits = cpf.replace(/\D/g, "");

  if (digits.length !== 11) return cpf;

  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

function formatCep(cep: string) {
  const digits = cep.replace(/\D/g, "");

  if (digits.length !== 8) return cep;

  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

export default function AdminManualShipping({
  shipments,
  onUpdateStatus,
}: Props) {
  const [filter, setFilter] = useState<
    "all" | ManualShipmentStatus
  >("all");

  const [search, setSearch] = useState("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [localError, setLocalError] = useState("");

  const counts = useMemo(
    () => ({
      all: shipments.length,
      pending: shipments.filter((item) => item.status === "pending").length,
      shipped: shipments.filter((item) => item.status === "shipped").length,
      delivered: shipments.filter((item) => item.status === "delivered").length,
      books: shipments.reduce((sum, item) => sum + item.quantity, 0),
    }),
    [shipments]
  );

  const filteredShipments = useMemo(() => {
    const term = search.trim().toLowerCase();

    return shipments.filter((item) => {
      const matchesStatus =
        filter === "all" || item.status === filter;

      const searchable = [
        item.recipient_name,
        item.customer_email,
        item.customer_phone,
        item.zip_code,
        item.street,
        item.number,
        item.neighborhood,
        item.city,
        item.state,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return matchesStatus && (!term || searchable.includes(term));
    });
  }, [shipments, filter, search]);

  async function changeStatus(
    id: string,
    status: ManualShipmentStatus
  ) {
    setUpdatingId(id);
    setLocalError("");

    try {
      await onUpdateStatus(id, status);
    } catch (error) {
      setLocalError(
        error instanceof Error
          ? error.message
          : "Não foi possível atualizar o envio."
      );
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <section className="space-y-6">
      <div>
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center border border-white/10 bg-white/[0.04]">
            <PackageCheck size={19} />
          </div>

          <div>
            <h2 className="text-lg font-medium">
              Envios manuais
            </h2>
            <p className="mt-1 text-xs text-white/40">
              Destinatários cadastrados fora dos pedidos da loja.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="border border-white/10 bg-white/[0.025] p-4">
          <p className="text-xs text-white/40">Destinatários</p>
          <p className="mt-2 text-2xl font-medium">{counts.all}</p>
        </div>

        <div className="border border-white/10 bg-white/[0.025] p-4">
          <p className="text-xs text-white/40">Aguardando envio</p>
          <p className="mt-2 text-2xl font-medium">{counts.pending}</p>
        </div>

        <div className="border border-white/10 bg-white/[0.025] p-4">
          <p className="text-xs text-white/40">Enviados</p>
          <p className="mt-2 text-2xl font-medium">{counts.shipped}</p>
        </div>

        <div className="border border-white/10 bg-white/[0.025] p-4">
          <p className="text-xs text-white/40">Livros</p>
          <p className="mt-2 text-2xl font-medium">{counts.books}</p>
        </div>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["all", "Todos"],
              ["pending", "Aguardando envio"],
              ["shipped", "Enviados"],
              ["delivered", "Entregues"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              className={`border px-3 py-2 text-xs transition ${
                filter === value
                  ? "border-white bg-white text-black"
                  : "border-white/10 text-white/55 hover:border-white/25 hover:text-white"
              }`}
            >
              {label}
              {value === "all"
                ? ` (${counts.all})`
                : ` (${counts[value]})`}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 border border-white/10 bg-white/[0.025] px-3">
          <Search size={15} className="text-white/35" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar destinatário..."
            className="h-10 w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-white/30 lg:w-64"
          />
        </div>
      </div>

      {localError && (
        <div className="border border-red-500/20 bg-red-500/[0.04] p-3 text-sm text-red-300">
          {localError}
        </div>
      )}

      {filteredShipments.length === 0 ? (
        <div className="border border-white/10 px-5 py-12 text-center text-sm text-white/40">
          Nenhum envio encontrado.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredShipments.map((item) => (
            <article
              key={item.id}
              className="border border-white/10 bg-white/[0.02] p-5"
            >
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-3">
                    <h3 className="text-sm font-medium">
                      {item.recipient_name}
                    </h3>

                    <span
                      className={`border px-2.5 py-1 text-[10px] ${statusStyles[item.status]}`}
                    >
                      {statusLabels[item.status]}
                    </span>
                  </div>

                  <div className="mt-4 grid gap-4 text-xs sm:grid-cols-2">
                    <div>
                      <p className="mb-1 text-white/35">Endereço</p>
                      <p className="leading-relaxed text-white/75">
                        {item.street}
                        {item.number ? `, ${item.number}` : ""}
                        {item.complement ? ` — ${item.complement}` : ""}
                        <br />
                        {[item.neighborhood, item.city, item.state]
                          .filter(Boolean)
                          .join(" · ")}
                        <br />
                        CEP: {formatCep(item.zip_code)}
                      </p>
                    </div>

                    <div>
                      <p className="mb-1 text-white/35">Contato</p>
                      <div className="space-y-1 text-white/75">
                        {item.customer_phone && (
                          <p>{formatPhone(item.customer_phone)}</p>
                        )}
                        {item.customer_email && (
                          <p className="break-all">{item.customer_email}</p>
                        )}
                        {item.customer_cpf && (
                          <p>CPF: {formatCpf(item.customer_cpf)}</p>
                        )}
                        {!item.customer_phone &&
                          !item.customer_email &&
                          !item.customer_cpf && (
                            <p className="text-white/35">
                              Nenhum contato cadastrado.
                            </p>
                          )}
                      </div>
                    </div>
                  </div>

                  <p className="mt-4 text-xs text-white/45">
                    Quantidade:{" "}
                    <span className="text-white/80">
                      {item.quantity} {item.quantity === 1 ? "livro" : "livros"}
                    </span>
                  </p>
                </div>

                <div className="w-full shrink-0 lg:w-52">
                  <label
                    htmlFor={`manual-status-${item.id}`}
                    className="mb-2 block text-xs text-white/40"
                  >
                    Atualizar status
                  </label>

                  <select
                    id={`manual-status-${item.id}`}
                    value={item.status}
                    disabled={updatingId === item.id}
                    onChange={(event) =>
                      changeStatus(
                        item.id,
                        event.target.value as ManualShipmentStatus
                      )
                    }
                    className="h-10 w-full border border-white/10 bg-[#151515] px-3 text-xs text-white outline-none transition focus:border-white/30 disabled:opacity-50"
                  >
                    <option value="pending">Aguardando envio</option>
                    <option value="shipped">Enviado</option>
                    <option value="delivered">Entregue</option>
                  </select>

                  {updatingId === item.id && (
                    <p className="mt-2 text-[10px] text-white/35">
                      Salvando alteração...
                    </p>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
