
import { useMemo, useState } from "react";
import {
  Printer,
  Search,
  Package,
  Truck,
  CheckCircle2,
  MapPin,
  ClipboardList,
  RefreshCw,
  Upload,
  FileText,
  AlertTriangle,
  Check,
  X,
  ScanSearch,
} from "lucide-react";

import * as pdfjsLib from "pdfjs-dist";
import pdfjsWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";

import type { AdminOrder } from "@/components/admin/AdminOrders";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

type ImportItem = {
  order_id: string;
  tracking_code: string;
};

type ImportResult = {
  order_id: string;
  tracking_code: string;
  success: boolean;
  error?: string;
};

type ImportResponse = {
  imported: number;
  errors: number;
  results: ImportResult[];
};

type Props = {
  orders: AdminOrder[];
  onImportTracking: (items: ImportItem[]) => Promise<ImportResponse>;
};

type ShippingTab = "pending" | "shipped" | "delivered";

type ImportedObject = {
  id: string;
  trackingCode: string;
  zipCode: string;
  matchedOrderId: string;
  status: "matched" | "ambiguous" | "unmatched";
};

function onlyDigits(value: string) {
  return value.replace(/\D/g, "");
}

function normalizeZip(value: string) {
  return onlyDigits(value).slice(0, 8);
}

function extractObjects(text: string): ImportedObject[] {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const objects: ImportedObject[] = [];
  let currentZip = "";

  for (const line of lines) {
    const zipMatch = line.match(/\b\d{5}-?\d{3}\b/);

    if (zipMatch) {
      currentZip = normalizeZip(zipMatch[0]);
    }

    const trackingMatches = line.match(/\b[A-Z]{2}\d{9}[A-Z]{2}\b/gi);

    if (trackingMatches) {
      for (const trackingCode of trackingMatches) {
        objects.push({
          id: `${trackingCode}-${objects.length}`,
          trackingCode: trackingCode.toUpperCase(),
          zipCode: currentZip,
          matchedOrderId: "",
          status: "unmatched",
        });
      }
    }
  }

  return objects;
}

async function extractPdfText(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();

  const pdf = await pdfjsLib.getDocument({
    data: new Uint8Array(buffer),
  }).promise;

  const pages: string[] = [];

  for (
    let pageNumber = 1;
    pageNumber <= pdf.numPages;
    pageNumber++
  ) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();

    const items: {
      x: number;
      y: number;
      text: string;
    }[] = [];

    for (const item of content.items) {
      if (!("str" in item) || !("transform" in item)) {
        continue;
      }

      const text = item.str.trim();

      if (!text) continue;

      items.push({
        x: item.transform[4],
        y: item.transform[5],
        text,
      });
    }

    items.sort((a, b) => {
      if (Math.abs(a.y - b.y) > 2) {
        return b.y - a.y;
      }

      return a.x - b.x;
    });

    const groupedLines: {
      y: number;
      items: { x: number; text: string }[];
    }[] = [];

    for (const item of items) {
      let line = groupedLines.find(
        (group) => Math.abs(group.y - item.y) <= 2
      );

      if (!line) {
        line = {
          y: item.y,
          items: [],
        };

        groupedLines.push(line);
      }

      line.items.push({
        x: item.x,
        text: item.text,
      });
    }

    groupedLines.sort((a, b) => b.y - a.y);

    const pageLines = groupedLines.map((line) =>
      line.items
        .sort((a, b) => a.x - b.x)
        .map((item) => item.text)
        .join(" ")
    );

    pages.push(pageLines.join("\n"));
  }

  return pages.join("\n");
}

export default function AdminShipping({
  orders,
  onImportTracking,
}: Props) {
  const [activeTab, setActiveTab] =
    useState<ShippingTab>("pending");

  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    new Set()
  );

  const [showImport, setShowImport] = useState(false);
  const [receiptText, setReceiptText] = useState("");
  const [selectedFileName, setSelectedFileName] = useState("");
  const [readingFile, setReadingFile] = useState(false);

  const [importedObjects, setImportedObjects] = useState<
    ImportedObject[]
  >([]);

  const [importError, setImportError] = useState("");
  const [importFeedback, setImportFeedback] = useState("");
  const [importing, setImporting] = useState(false);

  const paidOrders = useMemo(
    () => orders.filter((order) => order.payment_status === "paid"),
    [orders]
  );

  const pendingOrders = paidOrders.filter(
    (order) => order.shipping_status === "pending"
  );

  const shippedOrders = paidOrders.filter(
    (order) => order.shipping_status === "shipped"
  );

  const deliveredOrders = paidOrders.filter(
    (order) => order.shipping_status === "delivered"
  );

  const currentOrders = useMemo(() => {
    const source =
      activeTab === "pending"
        ? pendingOrders
        : activeTab === "shipped"
          ? shippedOrders
          : deliveredOrders;

    const term = search.trim().toLowerCase();

    if (!term) return source;

    return source.filter((order) => {
      const searchable = [
        order.customer_name,
        order.customer_email,
        order.customer_phone,
        order.id,
        order.tracking_code,
        order.city,
        order.state,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return searchable.includes(term);
    });
  }, [
    activeTab,
    pendingOrders,
    shippedOrders,
    deliveredOrders,
    search,
  ]);

  const selectedOrders = pendingOrders.filter((order) =>
    selectedIds.has(order.id)
  );

  const allVisibleSelected =
    currentOrders.length > 0 &&
    currentOrders.every((order) => selectedIds.has(order.id));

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
  }

  function toggleAll() {
    setSelectedIds((current) => {
      const next = new Set(current);

      if (allVisibleSelected) {
        currentOrders.forEach((order) => next.delete(order.id));
      } else {
        currentOrders.forEach((order) => next.add(order.id));
      }

      return next;
    });
  }

  function formatAddress(order: AdminOrder) {
    return [
      order.street,
      order.number,
      order.complement,
      order.neighborhood,
      order.city,
      order.state,
      order.zip_code ? `CEP ${order.zip_code}` : null,
    ]
      .filter(Boolean)
      .join(", ");
  }

  function escapeHtml(value: unknown) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function printShippingList() {
    const list =
      selectedOrders.length > 0
        ? selectedOrders
        : currentOrders.filter(
            (order) => order.shipping_status === "pending"
          );

    if (list.length === 0) return;

    const rows = list
      .map(
        (order, index) => `
          <tr>
            <td>${index + 1}</td>
            <td>
              <strong>${escapeHtml(order.customer_name)}</strong>
              <br />
              ${escapeHtml(order.customer_phone || "Sem telefone")}
            </td>
            <td>${escapeHtml(formatAddress(order) || "Endereço não informado")}</td>
            <td>${escapeHtml(order.quantity)}</td>
            <td>________________________</td>
          </tr>
        `
      )
      .join("");

    const printWindow = window.open("", "_blank");

    if (!printWindow) {
      window.alert(
        "O navegador bloqueou a impressão. Permita pop-ups para este site e tente novamente."
      );
      return;
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html lang="pt-BR">
        <head>
          <meta charset="UTF-8" />
          <title>Lista de expedição - Intimus</title>
          <style>
            * { box-sizing: border-box; }
            body {
              font-family: Arial, sans-serif;
              color: #222;
              padding: 24px;
              font-size: 11px;
            }
            h1 { font-size: 22px; margin: 0 0 5px; }
            .subtitle { color: #666; margin-bottom: 22px; }
            .summary {
              padding: 12px;
              background: #f3f3f3;
              margin-bottom: 20px;
            }
            table {
              width: 100%;
              border-collapse: collapse;
            }
            th, td {
              border: 1px solid #ccc;
              padding: 9px 7px;
              text-align: left;
              vertical-align: top;
              overflow-wrap: anywhere;
            }
            th { background: #eee; }
            tr { page-break-inside: avoid; }
            @page { size: A4 landscape; margin: 12mm; }
          </style>
        </head>
        <body>
          <h1>Intimus — Lista de expedição</h1>
          <p class="subtitle">
            Instituto Acesso Global · Gerado em
            ${escapeHtml(new Date().toLocaleString("pt-BR"))}
          </p>

          <div class="summary">
            Total de pedidos: <strong>${list.length}</strong>
          </div>

          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Comprador</th>
                <th>Endereço de entrega</th>
                <th>Qtd.</th>
                <th>Conferência / postagem</th>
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

  function processReceipt(sourceText = receiptText) {
    setImportError("");
    setImportFeedback("");

    if (!sourceText.trim()) {
      setImportError(
        "Cole o conteúdo do comprovante ou selecione um arquivo."
      );
      return;
    }

    const extracted = extractObjects(sourceText);

    if (extracted.length === 0) {
      setImportError(
        "Nenhum código de rastreamento foi encontrado. Confira o texto ou o arquivo selecionado."
      );
      setImportedObjects([]);
      return;
    }

    const updated = extracted.map((item) => {
      if (!item.zipCode) {
        return { ...item, status: "unmatched" as const };
      }

      const matches = pendingOrders.filter(
        (order) =>
          normalizeZip(order.zip_code || "") === item.zipCode
      );

      if (matches.length === 1) {
        return {
          ...item,
          matchedOrderId: matches[0].id,
          status: "matched" as const,
        };
      }

      if (matches.length > 1) {
        return { ...item, status: "ambiguous" as const };
      }

      return { ...item, status: "unmatched" as const };
    });

    setImportedObjects(updated);
  }

  async function handleFileUpload(file?: File) {
    if (!file) return;

    setImportError("");
    setImportFeedback("");
    setImportedObjects([]);
    setReadingFile(true);
    setSelectedFileName(file.name);

    try {
      const extension = file.name.split(".").pop()?.toLowerCase();

      let content = "";

      if (extension === "pdf") {
        content = await extractPdfText(file);
      } else if (extension === "txt" || extension === "csv") {
        content = await file.text();
      } else {
        throw new Error(
          "Formato não suportado. Selecione um arquivo PDF, TXT ou CSV."
        );
      }

      if (!content.trim()) {
        throw new Error(
          "Não foi possível extrair texto desse arquivo. Se for um PDF digitalizado como imagem, será necessário utilizar OCR."
        );
      }

      setReceiptText(content);
      processReceipt(content);
    } catch (error) {
      setImportError(
        error instanceof Error
          ? error.message
          : "Não foi possível ler o arquivo."
      );
    } finally {
      setReadingFile(false);
    }
  }

  function updateMatch(objectId: string, orderId: string) {
    setImportedObjects((current) =>
      current.map((item) =>
        item.id === objectId
          ? {
              ...item,
              matchedOrderId: orderId,
              status: orderId ? "matched" : "unmatched",
            }
          : item
      )
    );

    setImportError("");
    setImportFeedback("");
  }

  function resetImport() {
    setReceiptText("");
    setSelectedFileName("");
    setImportedObjects([]);
    setImportError("");
    setImportFeedback("");
  }

  const matchedCount = importedObjects.filter(
    (item) => item.status === "matched" && item.matchedOrderId
  ).length;

  const duplicateOrderIds = useMemo(() => {
    const counts = new Map<string, number>();

    importedObjects.forEach((item) => {
      if (item.matchedOrderId) {
        counts.set(
          item.matchedOrderId,
          (counts.get(item.matchedOrderId) || 0) + 1
        );
      }
    });

    return new Set(
      [...counts.entries()]
        .filter(([, count]) => count > 1)
        .map(([id]) => id)
    );
  }, [importedObjects]);

  const duplicateTrackingCodes = useMemo(() => {
    const counts = new Map<string, number>();

    importedObjects.forEach((item) => {
      counts.set(
        item.trackingCode,
        (counts.get(item.trackingCode) || 0) + 1
      );
    });

    return new Set(
      [...counts.entries()]
        .filter(([, count]) => count > 1)
        .map(([code]) => code)
    );
  }, [importedObjects]);

  const hasImportConflicts = importedObjects.some((item) => {
    const alreadyUsed = orders.some(
      (order) =>
        order.tracking_code?.toUpperCase() === item.trackingCode
    );

    return (
      alreadyUsed ||
      duplicateTrackingCodes.has(item.trackingCode) ||
      duplicateOrderIds.has(item.matchedOrderId)
    );
  });

  const canImport =
    importedObjects.length > 0 &&
    matchedCount === importedObjects.length &&
    !hasImportConflicts &&
    !importing &&
    !readingFile;

  async function handleImport() {
    setImportError("");
    setImportFeedback("");

    if (!canImport) {
      setImportError(
        "Revise todas as associações. Existem pedidos pendentes ou códigos duplicados."
      );
      return;
    }

    const confirmed = window.confirm(
      `Confirma a importação de ${importedObjects.length} rastreamento(s)?\n\nOs pedidos selecionados serão marcados como enviados e os códigos serão salvos no banco de dados.`
    );

    if (!confirmed) return;

    const items: ImportItem[] = importedObjects.map((item) => ({
      order_id: item.matchedOrderId,
      tracking_code: item.trackingCode,
    }));

    setImporting(true);

    try {
      const response = await onImportTracking(items);

      const successfulIds = new Set(
        response.results
          .filter((result) => result.success)
          .map((result) => result.order_id)
      );

      if (successfulIds.size > 0) {
        setImportedObjects((current) =>
          current.filter(
            (item) => !successfulIds.has(item.matchedOrderId)
          )
        );
      }

      if (response.errors === 0) {
        setImportFeedback(
          `${response.imported} rastreamento(s) importado(s) com sucesso.`
        );

        setImportedObjects([]);
        setReceiptText("");
        setSelectedFileName("");
      } else {
        setImportFeedback(
          `${response.imported} importado(s) com sucesso. ${response.errors} registro(s) precisam de revisão.`
        );

        const failedResults = response.results.filter(
          (result) => !result.success
        );

        setImportError(
          failedResults
            .map(
              (result) =>
                `${result.tracking_code}: ${result.error || "Falha na importação."}`
            )
            .join("\n")
        );
      }
    } catch (error) {
      setImportError(
        error instanceof Error
          ? error.message
          : "Não foi possível importar os rastreamentos."
      );
    } finally {
      setImporting(false);
    }
  }

  const tabs = [
    {
      id: "pending" as const,
      label: "Aguardando postagem",
      count: pendingOrders.length,
      icon: Package,
    },
    {
      id: "shipped" as const,
      label: "Enviados",
      count: shippedOrders.length,
      icon: Truck,
    },
    {
      id: "delivered" as const,
      label: "Entregues",
      count: deliveredOrders.length,
      icon: CheckCircle2,
    },
  ];

  return (
    <div className="space-y-7">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-3xl font-medium tracking-tight">
            Expedição
          </h2>
          <p className="mt-2 text-sm text-white/40">
            Organize os pedidos pagos e prepare as postagens.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowImport((value) => !value)}
            className="flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-black transition hover:bg-white/90"
          >
            <Upload size={15} />
            Importar rastreamentos
          </button>

          <button
            type="button"
            onClick={() => {
              setSearch("");
              setSelectedIds(new Set());
            }}
            className="flex items-center justify-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-sm text-white/65 transition hover:bg-white/[0.06] hover:text-white"
          >
            <RefreshCw size={15} />
            Limpar seleção e busca
          </button>
        </div>
      </div>

      {showImport && (
        <section className="space-y-5 rounded-2xl border border-white/10 bg-white/[0.025] p-5 md:p-6">
          <div className="flex items-start gap-3">
            <div className="rounded-xl border border-white/10 bg-white/5 p-3">
              <FileText size={20} className="text-white/70" />
            </div>
            <div>
              <h3 className="text-lg font-medium">
                Importação de comprovante dos Correios
              </h3>
              <p className="mt-1 text-sm text-white/40">
                Cole o texto do comprovante ou selecione um arquivo
                para identificar os códigos e localizar os pedidos
                pelo CEP.
              </p>
            </div>
          </div>

          <textarea
            value={receiptText}
            onChange={(event) => {
              setReceiptText(event.target.value);
              setSelectedFileName("");
              setImportError("");
              setImportFeedback("");
            }}
            placeholder={`Cole aqui o texto completo do comprovante.

Exemplo:
IMPRESSO LIVRO REG
CEP 11540-200
OBJETO YD065252737BR
IMPRESSO LIVRO REG
CEP 03617-110
OBJETO YD065252825BF`}
            rows={9}
            className="w-full resize-y rounded-xl border border-white/10 bg-[#111] p-4 font-mono text-xs leading-6 text-white/80 outline-none placeholder:text-white/25 focus:border-white/30"
          />

          <div className="flex flex-col gap-3 rounded-xl border border-dashed border-white/15 bg-black/20 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-white/5 p-2.5">
                <FileText size={19} className="text-white/60" />
              </div>

              <div>
                <p className="text-sm font-medium text-white/80">
                  Importar comprovante por arquivo
                </p>

                <p className="mt-1 text-xs text-white/40">
                  PDF, CSV ou TXT
                </p>

                {selectedFileName && (
                  <p className="mt-1 text-xs text-emerald-300">
                    Arquivo: {selectedFileName}
                  </p>
                )}
              </div>
            </div>

            <label
              className={`flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-white/10 px-4 py-2.5 text-sm text-white/75 transition hover:bg-white/5 ${
                readingFile || importing
                  ? "pointer-events-none opacity-50"
                  : ""
              }`}
            >
              {readingFile ? (
                <>
                  <RefreshCw size={15} className="animate-spin" />
                  Lendo arquivo...
                </>
              ) : (
                <>
                  <Upload size={15} />
                  Escolher arquivo
                </>
              )}

              <input
                type="file"
                accept=".pdf,.csv,.txt,application/pdf,text/csv,text/plain"
                disabled={readingFile || importing}
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];

                  if (file) {
                    void handleFileUpload(file);
                  }

                  event.target.value = "";
                }}
              />
            </label>
          </div>

          {importError && (
            <div className="flex items-start gap-2 whitespace-pre-wrap rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              {importError}
            </div>
          )}

          {importFeedback && (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-sm text-emerald-300">
              <Check size={16} className="mt-0.5 shrink-0" />
              {importFeedback}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => processReceipt()}
              disabled={importing || readingFile}
              className="flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-black transition hover:bg-white/90 disabled:opacity-50"
            >
              <ScanSearch size={16} />
              Analisar comprovante
            </button>

            <button
              type="button"
              onClick={resetImport}
              disabled={importing || readingFile}
              className="rounded-xl border border-white/10 px-4 py-3 text-sm text-white/60 hover:bg-white/5 disabled:opacity-50"
            >
              Limpar
            </button>
          </div>

          {importedObjects.length > 0 && (
            <div className="space-y-4 border-t border-white/10 pt-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="font-medium">
                    Conferência dos objetos
                  </h4>
                  <p className="mt-1 text-xs text-white/40">
                    {importedObjects.length} código(s) identificado(s).
                    Confira cada associação antes de importar.
                  </p>
                </div>

                <div className="flex gap-2 text-xs">
                  <span className="rounded-full bg-emerald-400/10 px-3 py-1.5 text-emerald-300">
                    {matchedCount} associado(s)
                  </span>
                  <span className="rounded-full bg-amber-400/10 px-3 py-1.5 text-amber-300">
                    {importedObjects.length - matchedCount} pendente(s)
                  </span>
                </div>
              </div>

              <div className="space-y-3">
                {importedObjects.map((item) => {
                  const selectedOrder = orders.find(
                    (order) => order.id === item.matchedOrderId
                  );

                  const duplicateTracking =
                    orders.some(
                      (order) =>
                        order.tracking_code?.toUpperCase() ===
                        item.trackingCode
                    ) ||
                    duplicateTrackingCodes.has(item.trackingCode);

                  const duplicateOrder =
                    !!item.matchedOrderId &&
                    duplicateOrderIds.has(item.matchedOrderId);

                  const usedByAnotherItem = importedObjects.some(
                    (other) =>
                      other.id !== item.id &&
                      other.matchedOrderId === item.matchedOrderId &&
                      !!item.matchedOrderId
                  );

                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-white/10 bg-black/20 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-mono text-sm text-white">
                            {item.trackingCode}
                          </p>
                          <p className="mt-1 text-xs text-white/40">
                            CEP identificado:{" "}
                            {item.zipCode
                              ? item.zipCode.replace(
                                  /^(\d{5})(\d{3})$/,
                                  "$1-$2"
                                )
                              : "Não identificado"}
                          </p>
                        </div>

                        {duplicateTracking ? (
                          <span className="flex items-center gap-1 rounded-full bg-red-400/10 px-2.5 py-1 text-xs text-red-300">
                            <X size={13} />
                            Código duplicado
                          </span>
                        ) : duplicateOrder ? (
                          <span className="flex items-center gap-1 rounded-full bg-red-400/10 px-2.5 py-1 text-xs text-red-300">
                            <X size={13} />
                            Pedido repetido
                          </span>
                        ) : item.status === "matched" ? (
                          <span className="flex items-center gap-1 rounded-full bg-emerald-400/10 px-2.5 py-1 text-xs text-emerald-300">
                            <Check size={13} />
                            Associado
                          </span>
                        ) : item.status === "ambiguous" ? (
                          <span className="flex items-center gap-1 rounded-full bg-amber-400/10 px-2.5 py-1 text-xs text-amber-300">
                            <AlertTriangle size={13} />
                            CEP duplicado
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-xs text-white/50">
                            <AlertTriangle size={13} />
                            Revisão necessária
                          </span>
                        )}
                      </div>

                      <div className="mt-4">
                        <label className="mb-2 block text-xs text-white/45">
                          Pedido correspondente
                        </label>

                        <select
                          value={item.matchedOrderId}
                          disabled={importing}
                          onChange={(event) =>
                            updateMatch(item.id, event.target.value)
                          }
                          className="w-full rounded-lg border border-white/10 bg-[#171717] px-3 py-3 text-sm text-white outline-none focus:border-white/30 disabled:opacity-50"
                        >
                          <option value="">
                            Selecione o pedido manualmente
                          </option>

                          {pendingOrders.map((order) => {
                            const usedByOther = importedObjects.some(
                              (other) =>
                                other.id !== item.id &&
                                other.matchedOrderId === order.id
                            );

                            return (
                              <option
                                key={order.id}
                                value={order.id}
                                disabled={usedByOther}
                              >
                                {order.customer_name} — Pedido #
                                {order.id.slice(0, 8)}
                                {normalizeZip(order.zip_code || "") !==
                                item.zipCode
                                  ? " (outro CEP)"
                                  : ""}
                                {usedByOther
                                  ? " (já selecionado)"
                                  : ""}
                              </option>
                            );
                          })}
                        </select>

                        {selectedOrder && (
                          <p className="mt-2 text-xs text-white/50">
                            {selectedOrder.customer_name} ·{" "}
                            {formatAddress(selectedOrder)}
                          </p>
                        )}

                        {usedByAnotherItem && (
                          <p className="mt-2 text-xs text-red-300">
                            Este pedido já está associado a outro código.
                          </p>
                        )}
                      </div>

                      {duplicateTracking && (
                        <p className="mt-3 text-xs text-red-300">
                          Este código já está cadastrado ou aparece mais
                          de uma vez nesta importação.
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="rounded-xl border border-amber-400/20 bg-amber-400/[0.06] p-4 text-sm text-amber-200/80">
                <div className="flex items-start gap-2">
                  <AlertTriangle size={17} className="mt-0.5 shrink-0" />
                  <p>
                    Confira cuidadosamente os códigos e os destinatários.
                    A importação marcará os pedidos como enviados e
                    registrará a postagem no histórico.
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-white/40">
                  {canImport
                    ? `${importedObjects.length} pedido(s) pronto(s) para importar.`
                    : "Resolva todas as pendências e duplicidades para liberar a importação."}
                </p>

                <button
                  type="button"
                  onClick={handleImport}
                  disabled={!canImport}
                  className="flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {importing ? (
                    <>
                      <RefreshCw size={16} className="animate-spin" />
                      Importando...
                    </>
                  ) : (
                    <>
                      <Upload size={16} />
                      Confirmar e importar rastreamentos
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <SummaryCard
          label="Aguardando postagem"
          value={pendingOrders.length}
          icon={<Package size={20} />}
        />
        <SummaryCard
          label="Enviados"
          value={shippedOrders.length}
          icon={<Truck size={20} />}
        />
        <SummaryCard
          label="Entregues"
          value={deliveredOrders.length}
          icon={<CheckCircle2 size={20} />}
        />
      </div>

      <div className="flex flex-col gap-2 border-b border-white/10 sm:flex-row">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setSearch("");
              }}
              className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm transition-colors ${
                active
                  ? "border-white text-white"
                  : "border-transparent text-white/45 hover:text-white/80"
              }`}
            >
              <Icon size={16} />
              {tab.label}
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs">
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-md">
          <Search
            size={16}
            className="absolute left-3 top-3.5 text-white/35"
          />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar cliente ou pedido"
            className="w-full rounded-xl border border-white/[0.09] bg-[#171717] py-3 pl-10 pr-4 text-sm text-white outline-none transition focus:border-white/25"
          />
        </div>

        {activeTab === "pending" && (
          <button
            type="button"
            onClick={printShippingList}
            disabled={currentOrders.length === 0}
            className="flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-black transition hover:bg-white/90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Printer size={16} />
            {selectedOrders.length > 0
              ? `Imprimir ${selectedOrders.length} selecionado(s)`
              : "Imprimir lista de postagem"}
          </button>
        )}
      </div>

      {activeTab === "pending" && currentOrders.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.025] p-4">
          <label className="flex cursor-pointer items-center gap-3 text-sm text-white/70">
            <input
              type="checkbox"
              checked={allVisibleSelected}
              onChange={toggleAll}
              className="h-4 w-4 accent-white"
            />
            Selecionar todos os pedidos visíveis
          </label>

          <span className="text-xs text-white/40">
            {selectedIds.size} selecionado(s)
          </span>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.015]">
        {currentOrders.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <ClipboardList
              size={30}
              className="mx-auto mb-4 text-white/25"
            />
            <p className="text-sm text-white/65">
              {search
                ? "Nenhum pedido encontrado para essa busca."
                : activeTab === "pending"
                  ? "Não há pedidos aguardando postagem."
                  : activeTab === "shipped"
                    ? "Nenhum pedido enviado."
                    : "Nenhum pedido entregue."}
            </p>
            <p className="mt-2 text-xs text-white/35">
              Os pedidos pagos serão organizados automaticamente nesta tela.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {currentOrders.map((order) => (
              <div
                key={order.id}
                className="flex flex-col gap-4 p-5 transition-colors hover:bg-white/[0.025] sm:flex-row sm:items-start"
              >
                {activeTab === "pending" && (
                  <input
                    type="checkbox"
                    checked={selectedIds.has(order.id)}
                    onChange={() => toggleOrder(order.id)}
                    aria-label={`Selecionar ${order.customer_name}`}
                    className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-white"
                  />
                )}

                <div className="min-w-0 flex-1 space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-medium text-white/90">
                      {order.customer_name}
                    </h3>
                    <span className="rounded-full bg-emerald-400/10 px-2.5 py-1 text-xs text-emerald-300">
                      Pago
                    </span>
                    <span className="text-xs text-white/30">
                      Pedido #{order.id.slice(0, 8)}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-3 text-sm md:grid-cols-2">
                    <div className="flex items-start gap-2 text-white/55">
                      <MapPin
                        size={15}
                        className="mt-0.5 shrink-0 text-white/30"
                      />
                      <span>
                        {formatAddress(order) || "Endereço não informado"}
                      </span>
                    </div>

                    <div className="space-y-1 text-white/50">
                      <p>
                        Telefone: {order.customer_phone || "Não informado"}
                      </p>
                      <p>
                        Quantidade: {order.quantity} livro(s)
                      </p>
                    </div>
                  </div>

                  {order.tracking_code && (
                    <p className="text-xs text-white/45">
                      Rastreamento: {order.tracking_code}
                    </p>
                  )}
                </div>

                <div className="shrink-0 text-left sm:text-right">
                  <p className="text-xs text-white/35">
                    Data da compra
                  </p>
                  <p className="mt-1 text-sm text-white/65">
                    {new Date(order.created_at).toLocaleDateString("pt-BR")}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <p className="text-xs text-white/30">
        A fila considera somente pedidos com pagamento confirmado.
        Os dados são atualizados junto com a lista geral do painel.
      </p>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5">
      <div className="mb-4 flex items-center justify-between">
        <span className="text-sm text-white/45">{label}</span>
        <span className="text-white/40">{icon}</span>
      </div>
      <p className="text-3xl font-semibold tabular-nums">{value}</p>
    </div>
  );
}
