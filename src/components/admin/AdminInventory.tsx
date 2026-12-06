
import { useState } from "react";
import {
  Plus,
  AlertTriangle,
  History,
  RefreshCw,
  Save,
} from "lucide-react";

export type InventoryData = {
  id: number;
  product_name: string;
  current_stock: number | null;
  minimum_stock: number;
  updated_at: string;
};

export type InventoryMovement = {
  id: string;
  order_id: string | null;
  movement_type: string;
  quantity_change: number;
  description: string | null;
  created_at: string;
};

type Props = {
  inventory: InventoryData | null;
  movements: InventoryMovement[];
  loading: boolean;
  onManage: (
    action: string,
    quantity: number | null,
    minimum: number | null,
    description: string
  ) => Promise<void>;
};

export default function AdminInventory({
  inventory,
  movements,
  loading,
  onManage,
}: Props) {
  const [initialStock, setInitialStock] = useState("");
  const [entryQuantity, setEntryQuantity] = useState("");
  const [minimumStock, setMinimumStock] = useState(
    String(inventory?.minimum_stock ?? 5)
  );
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const lowStock =
    inventory?.current_stock !== null &&
    inventory?.current_stock !== undefined &&
    inventory.current_stock <= inventory.minimum_stock;

  async function submit(
    action: "initialize" | "entry" | "minimum"
  ) {
    setError("");
    setMessage("");

    const quantity =
      action === "initialize"
        ? Number(initialStock)
        : action === "entry"
          ? Number(entryQuantity)
          : null;

    const minimum =
      action === "minimum" ? Number(minimumStock) : null;

    if (
      action === "initialize" &&
      (initialStock.trim() === "" ||
        !Number.isInteger(quantity) ||
        quantity! < 0)
    ) {
      setError("Informe uma quantidade inicial válida.");
      return;
    }

    if (
      action === "entry" &&
      (entryQuantity.trim() === "" ||
        !Number.isInteger(quantity) ||
        quantity! <= 0)
    ) {
      setError("A quantidade de entrada deve ser maior que zero.");
      return;
    }

    if (
      action === "minimum" &&
      (minimumStock.trim() === "" ||
        !Number.isInteger(minimum) ||
        minimum! < 0)
    ) {
      setError("Informe um estoque mínimo válido.");
      return;
    }

    setSaving(true);

    try {
      await onManage(action, quantity, minimum, description);
      setMessage("Alteração registrada com sucesso.");
      setInitialStock("");
      setEntryQuantity("");
      setDescription("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Não foi possível salvar."
      );
    } finally {
      setSaving(false);
    }
  }

  const movementName: Record<string, string> = {
    sale: "Venda",
    entry: "Entrada",
    adjustment: "Ajuste",
    return: "Devolução",
  };

  if (loading) {
    return <p className="text-white/50">Carregando estoque...</p>;
  }

  if (!inventory) {
    return (
      <p className="text-red-400">
        Não foi possível localizar o cadastro do estoque.
      </p>
    );
  }

  return (
    <div className="space-y-7">
      <div>
        <h2 className="text-3xl">Estoque</h2>
        <p className="text-sm text-white/40 mt-2">
          Controle os exemplares disponíveis do livro Intimus.
        </p>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="border border-white/10 p-6">
          <p className="text-sm text-white/45">Disponíveis</p>
          <p className="text-3xl mt-4">
            {inventory.current_stock === null
              ? "—"
              : inventory.current_stock}
          </p>
        </div>

        <div className="border border-white/10 p-6">
          <p className="text-sm text-white/45">Estoque mínimo</p>
          <p className="text-3xl mt-4">{inventory.minimum_stock}</p>
        </div>

        <div className="border border-white/10 p-6">
          <p className="text-sm text-white/45">Situação</p>
          <p className="text-xl mt-5">
            {inventory.current_stock === null
              ? "Não configurado"
              : inventory.current_stock === 0
                ? "Esgotado"
                : lowStock
                  ? "Estoque baixo"
                  : "Normal"}
          </p>
        </div>
      </section>

      {lowStock && (
        <div className="border border-yellow-500/30 bg-yellow-500/5 p-4 flex items-center gap-3">
          <AlertTriangle className="text-yellow-400" size={20} />
          <p className="text-sm text-yellow-300">
            Atenção: estoque atual no limite mínimo ou abaixo dele.
          </p>
        </div>
      )}

      {inventory.current_stock === null ? (
        <section className="border border-white/10 p-6">
          <h3 className="text-lg">Configurar estoque inicial</h3>
          <p className="text-sm text-white/40 mt-2 mb-5">
            Informe quantos exemplares estão disponíveis.
          </p>

          <label className="block text-sm text-white/50 mb-2">
            Quantidade inicial
          </label>
          <input
            type="number"
            min="0"
            step="1"
            value={initialStock}
            onChange={(e) => setInitialStock(e.target.value)}
            placeholder="Ex.: 100"
            className="w-full max-w-md bg-[#151515] border border-white/15 p-3 text-sm"
          />

          <label className="block text-sm text-white/50 mt-4 mb-2">
            Descrição (opcional)
          </label>
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Estoque inicial"
            className="w-full max-w-md bg-[#151515] border border-white/15 p-3 text-sm"
          />

          <button
            onClick={() => submit("initialize")}
            disabled={saving}
            className="mt-5 flex items-center gap-2 bg-white text-black px-5 py-3 text-sm disabled:opacity-50"
          >
            {saving ? <RefreshCw size={16} className="animate-spin" /> : <Save size={16} />}
            Definir estoque inicial
          </button>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <section className="border border-white/10 p-6">
            <div className="flex items-center gap-2 mb-5">
              <Plus size={18} />
              <h3 className="text-lg">Registrar entrada</h3>
            </div>

            <label className="block text-sm text-white/50 mb-2">
              Quantidade de exemplares
            </label>
            <input
              type="number"
              min="1"
              step="1"
              value={entryQuantity}
              onChange={(e) => setEntryQuantity(e.target.value)}
              placeholder="Ex.: 50"
              className="w-full bg-[#151515] border border-white/15 p-3 text-sm"
            />

            <label className="block text-sm text-white/50 mt-4 mb-2">
              Descrição (opcional)
            </label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Reposição de estoque"
              className="w-full bg-[#151515] border border-white/15 p-3 text-sm"
            />

            <button
              onClick={() => submit("entry")}
              disabled={saving}
              className="mt-5 flex items-center gap-2 bg-white text-black px-5 py-3 text-sm disabled:opacity-50"
            >
              <Plus size={16} /> Registrar entrada
            </button>
          </section>

          <section className="border border-white/10 p-6">
            <h3 className="text-lg mb-5">Estoque mínimo</h3>
            <p className="text-sm text-white/40 mb-4">
              Defina o limite que gera os alertas de estoque baixo.
            </p>

            <label className="block text-sm text-white/50 mb-2">
              Quantidade mínima
            </label>
            <input
              type="number"
              min="0"
              step="1"
              value={minimumStock}
              onChange={(e) => setMinimumStock(e.target.value)}
              className="w-full bg-[#151515] border border-white/15 p-3 text-sm"
            />

            <button
              onClick={() => submit("minimum")}
              disabled={saving}
              className="mt-5 flex items-center gap-2 border border-white/20 px-5 py-3 text-sm hover:bg-white/5 disabled:opacity-50"
            >
              <Save size={16} /> Salvar estoque mínimo
            </button>
          </section>
        </div>
      )}

      {error && <p className="text-sm text-red-400">{error}</p>}
      {message && <p className="text-sm text-green-400">{message}</p>}

      <section className="border border-white/10 p-6">
        <div className="flex items-center gap-2 mb-5">
          <History size={19} />
          <h3 className="text-lg">Histórico de movimentações</h3>
        </div>

        {movements.length === 0 ? (
          <p className="text-sm text-white/40">
            Nenhuma movimentação registrada.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[550px] text-sm text-left">
              <thead className="text-white/40 border-b border-white/10">
                <tr>
                  <th className="py-3 pr-4">Data</th>
                  <th className="py-3 pr-4">Tipo</th>
                  <th className="py-3 pr-4">Quantidade</th>
                  <th className="py-3">Descrição</th>
                </tr>
              </thead>
              <tbody>
                {movements.map((movement) => (
                  <tr key={movement.id} className="border-b border-white/5">
                    <td className="py-4 pr-4 text-white/50">
                      {new Date(movement.created_at).toLocaleString("pt-BR")}
                    </td>
                    <td className="py-4 pr-4">
                      {movementName[movement.movement_type] || movement.movement_type}
                    </td>
                    <td
                      className={`py-4 pr-4 ${
                        movement.quantity_change > 0
                          ? "text-green-400"
                          : "text-red-400"
                      }`}
                    >
                      {movement.quantity_change > 0 ? "+" : ""}
                      {movement.quantity_change}
                    </td>
                    <td className="py-4 text-white/50">
                      {movement.description || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
