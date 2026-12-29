import { useCallback, useEffect, useState } from "react";
import { LockKeyhole, RefreshCw } from "lucide-react";
import { supabase } from "@/lib/supabase";

import AdminSidebar, {
  type AdminSection,
} from "@/components/admin/AdminSidebar";

import AdminDashboard from "@/components/admin/AdminDashboard";
import AdminOrders, {
  type AdminOrder,
} from "@/components/admin/AdminOrders";

import AdminShipping from "@/components/admin/AdminShipping";

import AdminInventory, {
  type InventoryData,
  type InventoryMovement,
} from "@/components/admin/AdminInventory";

import AdminReports from "@/components/admin/AdminReports";

type AccessState =
  | "loading"
  | "checking"
  | "authorized"
  | "login"
  | "error";

type ManualShipmentStatus = "pending" | "shipped" | "delivered";

type ManualShipment = {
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
  tracking_code: string | null;
  tracking_url: string | null;
  created_at: string;
};

type TrackingStatus = "pending" | "posted" | "delivered";

type BulkTrackingItem = {
  order_id: string;
  tracking_code: string;
};

type BulkTrackingResult = {
  order_id: string;
  tracking_code: string;
  success: boolean;
  error?: string;
};

type BulkTrackingResponse = {
  imported: number;
  errors: number;
  results: BulkTrackingResult[];
};

const MANUAL_ORDER_PREFIX = "manual:";

export default function Admin() {
  const [activeSection, setActiveSection] =
    useState<AdminSection>("dashboard");

  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [manualShipments, setManualShipments] = useState<ManualShipment[]>([]);
  const [inventory, setInventory] = useState<InventoryData | null>(null);
  const [movements, setMovements] = useState<InventoryMovement[]>([]);

  const [loading, setLoading] = useState(true);
  const [inventoryLoading, setInventoryLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const [userId, setUserId] = useState<string | null>(null);
  const [accessState, setAccessState] =
    useState<AccessState>("loading");

  const [authReady, setAuthReady] = useState(false);
  const [authMessage, setAuthMessage] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  // AUTENTICAÇÃO
  useEffect(() => {
    let mounted = true;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      setUserId(session?.user?.id ?? null);
    });

    async function checkSession() {
      const { data, error } = await supabase.auth.getSession();

      if (!mounted) return;

      if (error) {
        setAuthMessage("Não foi possível verificar sua sessão.");
        setAccessState("error");
        setAuthReady(true);
        return;
      }

      setUserId(data.session?.user?.id ?? null);
      setAuthReady(true);
    }

    checkSession();

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // AUTORIZAÇÃO
  useEffect(() => {
    if (!authReady) return;

    let active = true;

    async function verifyAdmin() {
      if (!userId) {
        setAccessState("login");
        return;
      }

      setAccessState("checking");
      setAuthMessage("");

      const { data, error } = await supabase
        .from("admin_users")
        .select("user_id")
        .eq("user_id", userId)
        .maybeSingle();

      if (!active) return;

      if (error) {
        console.error("Erro ao verificar administrador:", error);
        setAuthMessage(
          "Não foi possível verificar suas permissões. Tente novamente."
        );
        setAccessState("error");
        return;
      }

      if (!data) {
        setAuthMessage(
          "Sua conta não possui autorização para acessar o painel."
        );

        await supabase.auth.signOut();

        if (active) setAccessState("login");
        return;
      }

      setAccessState("authorized");
    }

    verifyAdmin();

    return () => {
      active = false;
    };
  }, [userId, authReady]);

  async function handleLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!email.trim() || !password) {
      setAuthMessage("Informe seu e-mail e sua senha.");
      return;
    }

    setLoggingIn(true);
    setAuthMessage("");

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setAuthMessage(
          "Não foi possível entrar. Confira seus dados e tente novamente."
        );
      } else {
        setPassword("");
      }
    } catch {
      setAuthMessage("Não foi possível conectar ao serviço de autenticação.");
    } finally {
      setLoggingIn(false);
    }
  }

  // CARREGA PEDIDOS NORMAIS
  const loadOrders = useCallback(async () => {
    const { data, error } = await supabase
      .from("orders")
      .select(`
        id,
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
        unit_price,
        shipping_price,
        total,
        payment_status,
        payment_method,
        shipping_service_id,
        shipping_service_name,
        shipping_status,
        tracking_code,
        tracking_url,
        shipped_at,
        delivered_at,
        asaas_payment_id,
        created_at
      `)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("ERRO AO BUSCAR PEDIDOS:", error);
      throw error;
    }

    const receivedOrders = (data ?? []) as AdminOrder[];

    console.log("PEDIDOS RECEBIDOS DO SUPABASE:", receivedOrders);
    console.log("TOTAL RECEBIDO:", receivedOrders.length);
    console.log(
      "PEDIDOS PAGOS RECEBIDOS:",
      receivedOrders.filter((order) => order.payment_status === "paid").length
    );

    setOrders(receivedOrders);
  }, []);

  // CARREGA ENVIOS MANUAIS
  const loadManualShipments = useCallback(async () => {
    const { data, error } = await supabase
      .from("manual_shipments")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("ERRO AO BUSCAR ENVIOS MANUAIS:", error);
      throw error;
    }

    setManualShipments((data ?? []) as ManualShipment[]);
  }, []);

  // CONVERTE ENVIOS MANUAIS PARA O FORMATO DA LISTA DE PEDIDOS
  const manualOrders: AdminOrder[] = manualShipments.map((shipment) => ({
    id: `${MANUAL_ORDER_PREFIX}${shipment.id}`,
    source: "manual",
    customer_name: shipment.recipient_name,
    customer_email: shipment.customer_email ?? "",
    customer_phone: shipment.customer_phone,
    customer_cpf: shipment.customer_cpf,
    zip_code: shipment.zip_code,
    street: shipment.street,
    number: shipment.number,
    complement: shipment.complement,
    neighborhood: shipment.neighborhood,
    city: shipment.city,
    state: shipment.state,
    quantity: shipment.quantity,
    unit_price: 0,
    shipping_price: 0,
    total: 0,
    payment_status: "manual",
    payment_method: "Envio manual",
    shipping_service_id: null,
    shipping_service_name: "Envio manual",
    shipping_status: shipment.status,
    tracking_code: shipment.tracking_code ?? null,
    tracking_url: shipment.tracking_url ?? null,
    shipped_at: null,
    delivered_at: null,
    asaas_payment_id: null,
    created_at: shipment.created_at,
  }));

  // A LISTA COMBINADA É USADA SOMENTE NA ABA PEDIDOS
  const ordersForList = [...orders, ...manualOrders];

  // ATUALIZA STATUS E RASTREAMENTO DE ENVIO MANUAL
  async function updateManualShipment(
    id: string,
    status: ManualShipmentStatus,
    trackingCode: string,
    trackingUrl: string
  ) {
    const allowedStatuses: ManualShipmentStatus[] = [
      "pending",
      "shipped",
      "delivered",
    ];

    if (!allowedStatuses.includes(status)) {
      throw new Error("Status de envio inválido.");
    }

    const code = trackingCode.trim();
    const url = trackingUrl.trim();

    if ((status === "shipped" || status === "delivered") && !code) {
      throw new Error(
        "Informe o código de rastreamento antes de marcar como enviado ou entregue."
      );
    }

    if (url) {
      try {
        const parsedUrl = new URL(url);

        if (!["http:", "https:"].includes(parsedUrl.protocol)) {
          throw new Error();
        }
      } catch {
        throw new Error("Informe um link de rastreamento válido.");
      }
    }

    const { data, error } = await supabase
      .from("manual_shipments")
      .update({
        status,
        tracking_code: code || null,
        tracking_url: url || null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("id");

    if (error) {
      console.error("ERRO AO ATUALIZAR ENVIO MANUAL:", error);
      throw new Error(
        "Não foi possível salvar as informações do envio manual."
      );
    }

    if (!data || data.length !== 1) {
      throw new Error(
        "O envio não foi atualizado. Atualize a lista e tente novamente."
      );
    }

    await loadManualShipments();
  }

  // ESTOQUE
  const loadInventory = useCallback(async () => {
    const [stockResult, movementResult] = await Promise.all([
      supabase
        .from("inventory")
        .select("*")
        .eq("id", 1)
        .maybeSingle(),

      supabase
        .from("inventory_movements")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(30),
    ]);

    if (stockResult.error) throw stockResult.error;
    if (movementResult.error) throw movementResult.error;

    setInventory(stockResult.data as InventoryData | null);
    setMovements((movementResult.data ?? []) as InventoryMovement[]);
  }, []);

  // ATUALIZAÇÃO GERAL
  const refreshAll = useCallback(
    async (showLoading = false) => {
      if (showLoading) {
        setRefreshing(true);
        setLoading(true);
        setInventoryLoading(true);
      }

      setError("");

      try {
        await Promise.all([
          loadOrders(),
          loadInventory(),
          loadManualShipments(),
        ]);
      } catch (err) {
        console.error("ERRO AO ATUALIZAR PAINEL:", err);
        setError("Não foi possível atualizar os dados do painel.");
      } finally {
        setLoading(false);
        setInventoryLoading(false);
        setRefreshing(false);
      }
    },
    [loadOrders, loadInventory, loadManualShipments]
  );

  useEffect(() => {
    if (accessState !== "authorized") return;

    const timeout = window.setTimeout(() => {
      void refreshAll(true);
    }, 0);

    return () => window.clearTimeout(timeout);
  }, [accessState, refreshAll]);

  // ATUALIZAÇÃO AUTOMÁTICA
  useEffect(() => {
    if (accessState !== "authorized") return;

    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        refreshAll(false);
      }
    }, 60_000);

    return () => window.clearInterval(interval);
  }, [accessState, refreshAll]);

  async function logout() {
    await supabase.auth.signOut();

    setOrders([]);
    setManualShipments([]);
    setInventory(null);
    setMovements([]);
    setActiveSection("dashboard");
    setAuthMessage("");
    setAccessState("login");
  }

  // GERENCIAMENTO DE ESTOQUE
  async function manageInventory(
    action: string,
    quantity: number | null,
    minimum: number | null,
    description: string
  ) {
    const { error } = await supabase.rpc("admin_manage_inventory", {
      p_action: action,
      p_quantity: quantity,
      p_minimum_stock: minimum,
      p_description: description || null,
    });

    if (error) throw error;

    await loadInventory();
  }

  // RASTREAMENTO / STATUS INDIVIDUAL
  async function saveShipping(order: AdminOrder) {
    // Envios manuais salvam diretamente na tabela manual_shipments.
    if (order.source === "manual") {
      const manualId = order.id.replace(MANUAL_ORDER_PREFIX, "");

      if (!manualId || manualId === order.id) {
        throw new Error("Identificação do envio manual inválida.");
      }

      await updateManualShipment(
        manualId,
        order.shipping_status as ManualShipmentStatus,
        order.tracking_code ?? "",
        order.tracking_url ?? ""
      );

      return;
    }

    const trackingCode = order.tracking_code?.trim() || "";
    const trackingUrl = order.tracking_url?.trim() || "";
    const currentStatus = order.shipping_status || "pending";

    if (trackingUrl) {
      try {
        const url = new URL(trackingUrl);

        if (!["http:", "https:"].includes(url.protocol)) {
          throw new Error();
        }
      } catch {
        throw new Error("Informe um link de rastreamento válido.");
      }
    }

    let status: TrackingStatus;
    let description: string;

    if (currentStatus === "pending") {
      status = "pending";
      description = "Pedido aguardando postagem.";
    } else if (currentStatus === "shipped") {
      status = "posted";
      description = "Objeto postado e aguardando movimentação.";

      if (!trackingCode) {
        throw new Error(
          "Informe o código de rastreamento antes de registrar a postagem."
        );
      }
    } else if (currentStatus === "delivered") {
      status = "delivered";
      description = "Objeto entregue ao destinatário.";

      if (!trackingCode) {
        throw new Error(
          "Informe o código de rastreamento antes de registrar a entrega."
        );
      }
    } else {
      throw new Error("Status de envio inválido.");
    }

    const eventDate =
      status === "posted"
        ? order.shipped_at || new Date().toISOString()
        : status === "delivered"
          ? order.delivered_at || new Date().toISOString()
          : new Date().toISOString();

    const { data, error } = await supabase.functions.invoke(
      "update-order-tracking",
      {
        body: {
          order_id: order.id,
          tracking_code: trackingCode,
          tracking_url: trackingUrl,
          status,
          description,
          location: "",
          event_date: eventDate,
        },
      }
    );

    if (error) {
      console.error("Erro ao atualizar rastreamento:", error);

      throw new Error(
        "Não foi possível atualizar o rastreamento. Verifique sua sessão e tente novamente."
      );
    }

    if (data?.error || !data?.success) {
      throw new Error(
        data?.error || "Não foi possível salvar a movimentação."
      );
    }

    await loadOrders();
  }

  // IMPORTAÇÃO DE RASTREAMENTOS EM LOTE
  async function importBulkTracking(
    items: BulkTrackingItem[]
  ): Promise<BulkTrackingResponse> {
    if (items.length === 0) {
      throw new Error("Nenhum rastreamento foi selecionado.");
    }

    if (items.length > 100) {
      throw new Error("O limite é de 100 rastreamentos por importação.");
    }

    const { data, error } = await supabase.functions.invoke(
      "bulk-import-tracking",
      {
        body: { items },
      }
    );

    if (error) {
      console.error("Erro ao importar rastreamentos:", error);

      throw new Error(
        "Não foi possível conectar à função de importação. Verifique se ela foi publicada no Supabase."
      );
    }

    if (data?.error) throw new Error(data.error);

    if (
      !data ||
      !Array.isArray(data.results) ||
      typeof data.imported !== "number" ||
      typeof data.errors !== "number"
    ) {
      throw new Error(
        "A resposta da importação é inválida. Atualize a página e confira os pedidos."
      );
    }

    await loadOrders();

    return {
      imported: data.imported,
      errors: data.errors,
      results: data.results as BulkTrackingResult[],
    };
  }

  // MARCA PEDIDO NORMAL COMO PAGO
  async function markOrderAsPaid(orderId: string) {
    if (orderId.startsWith(MANUAL_ORDER_PREFIX)) {
      throw new Error("Envios manuais não possuem pagamento.");
    }

    const order = orders.find((item) => item.id === orderId);

    if (!order) {
      throw new Error("Pedido não encontrado. Atualize a lista.");
    }

    if (order.payment_status !== "pending") {
      throw new Error("Somente pedidos pendentes podem ser marcados como pagos.");
    }

    const { data, error } = await supabase
      .from("orders")
      .update({ payment_status: "paid" })
      .eq("id", orderId)
      .eq("payment_status", "pending")
      .select("id");

    if (error) throw error;

    if (!data || data.length !== 1) {
      throw new Error(
        "O status não foi alterado. O pedido pode já ter sido atualizado; atualize a lista."
      );
    }

    await loadOrders();
  }

  // ATUALIZAÇÃO EM LOTE: SEPARA PEDIDOS NORMAIS E ENVIOS MANUAIS
  async function saveBulkShipping(ids: string[], status: string) {
    const allowedStatuses: ManualShipmentStatus[] = [
      "pending",
      "shipped",
      "delivered",
    ];

    if (!allowedStatuses.includes(status as ManualShipmentStatus)) {
      throw new Error("Status de envio inválido.");
    }

    const uniqueIds = [...new Set(ids)];

    if (uniqueIds.length === 0) {
      throw new Error("Nenhum registro selecionado.");
    }

    const manualIds = uniqueIds
      .filter((id) => id.startsWith(MANUAL_ORDER_PREFIX))
      .map((id) => id.slice(MANUAL_ORDER_PREFIX.length));

    const normalIds = uniqueIds.filter(
      (id) => !id.startsWith(MANUAL_ORDER_PREFIX)
    );

    // Atualiza os envios manuais diretamente na tabela própria.
    if (manualIds.length > 0) {
      const { data, error } = await supabase
        .from("manual_shipments")
        .update({
          status,
          updated_at: new Date().toISOString(),
        })
        .in("id", manualIds)
        .select("id");

      if (error) {
        console.error("Erro ao atualizar envios manuais em lote:", error);
        throw new Error("Não foi possível atualizar os envios manuais.");
      }

      if (!data || data.length !== manualIds.length) {
        await loadManualShipments();
        throw new Error(
          "Nem todos os envios manuais foram atualizados. Confira a lista antes de tentar novamente."
        );
      }
    }

    // Mantém as validações e o fluxo atual dos pedidos normais.
    if (normalIds.length > 0) {
      const selectedOrders = orders.filter((order) =>
        normalIds.includes(order.id)
      );

      if (selectedOrders.length !== normalIds.length) {
        await loadManualShipments();
        throw new Error(
          "Não foi possível localizar todos os pedidos. Atualize a lista."
        );
      }

      const unpaidOrders = selectedOrders.filter(
        (order) => order.payment_status !== "paid"
      );

      if (unpaidOrders.length > 0) {
        await loadManualShipments();
        throw new Error(
          `Operação bloqueada: ${unpaidOrders.length} pedido(s) selecionado(s) ainda não foram pagos.`
        );
      }

      if (status === "pending") {
        const alreadyPosted = selectedOrders.some(
          (order) => order.shipping_status !== "pending"
        );

        if (alreadyPosted) {
          await loadManualShipments();
          throw new Error(
            "Não é possível voltar pedidos já postados ou entregues para aguardando postagem pela atualização em lote."
          );
        }
      }

      if (status !== "pending") {
        const withoutTracking = selectedOrders.filter(
          (order) => !order.tracking_code?.trim()
        );

        if (withoutTracking.length > 0) {
          await loadManualShipments();
          throw new Error(
            `${withoutTracking.length} pedido(s) não possuem código de rastreamento. Informe o código individualmente antes de atualizar em lote.`
          );
        }
      }

      const eventStatus: TrackingStatus =
        status === "pending"
          ? "pending"
          : status === "shipped"
            ? "posted"
            : "delivered";

      const description =
        status === "pending"
          ? "Pedido aguardando postagem."
          : status === "shipped"
            ? "Objeto postado e aguardando movimentação."
            : "Objeto entregue ao destinatário.";

      for (const order of selectedOrders) {
        const now = new Date().toISOString();

        const eventDate =
          status === "shipped"
            ? order.shipped_at || now
            : status === "delivered"
              ? order.delivered_at || now
              : now;

        const { data, error } = await supabase.functions.invoke(
          "update-order-tracking",
          {
            body: {
              order_id: order.id,
              tracking_code: order.tracking_code?.trim() || "",
              tracking_url: order.tracking_url?.trim() || "",
              status: eventStatus,
              description,
              location: "",
              event_date: eventDate,
            },
          }
        );

        if (error) {
          console.error(`Erro ao atualizar pedido ${order.id}:`, error);
          await Promise.all([loadOrders(), loadManualShipments()]);

          throw new Error(
            "Falha ao atualizar um dos pedidos. A lista foi atualizada; confira quais foram processados antes de tentar novamente."
          );
        }

        if (data?.error || !data?.success) {
          await Promise.all([loadOrders(), loadManualShipments()]);

          throw new Error(
            data?.error ||
              "Falha ao registrar uma das movimentações. Confira os pedidos atualizados."
          );
        }
      }
    }

    await Promise.all([loadOrders(), loadManualShipments()]);
  }

  // EXCLUSÃO DE PEDIDOS PENDENTES — SOMENTE PEDIDOS NORMAIS
  async function deletePendingOrders(ids: string[]) {
    const uniqueIds = [...new Set(ids)];

    if (uniqueIds.length === 0) {
      throw new Error("Nenhum pedido selecionado.");
    }

    if (uniqueIds.some((id) => id.startsWith(MANUAL_ORDER_PREFIX))) {
      throw new Error("Envios manuais não podem ser excluídos por esta ação.");
    }

    const selectedOrders = orders.filter((order) =>
      uniqueIds.includes(order.id)
    );

    if (selectedOrders.length !== uniqueIds.length) {
      throw new Error(
        "Não foi possível localizar todos os pedidos. Atualize a lista."
      );
    }

    if (
      selectedOrders.some((order) => order.payment_status !== "pending")
    ) {
      throw new Error(
        "Exclusão bloqueada: somente pedidos pendentes podem ser excluídos."
      );
    }

    const { data, error } = await supabase.rpc(
      "admin_delete_pending_orders",
      { p_order_ids: uniqueIds }
    );

    if (error) throw error;

    const deletedCount = Number(data);

    await loadOrders();

    if (deletedCount !== uniqueIds.length) {
      throw new Error(
        `O banco excluiu ${deletedCount} de ${uniqueIds.length} pedidos. Atualize a lista e confira os registros.`
      );
    }

    return deletedCount;
  }

  // EXPORTAÇÃO CSV
  function exportOrders(filteredOrders: AdminOrder[]) {
    const headers = [
      "Pedido",
      "Data",
      "Cliente",
      "E-mail",
      "Telefone",
      "CPF",
      "CEP",
      "Rua",
      "Número",
      "Complemento",
      "Bairro",
      "Cidade",
      "Estado",
      "Quantidade",
      "Valor unitário",
      "Frete",
      "Total",
      "Pagamento",
      "Método",
      "Status do envio",
      "Transportadora",
      "Rastreamento",
      "Link de rastreamento",
    ];

    const money = (value: number) =>
      (value / 100).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
      });

    const rows = filteredOrders.map((order) => [
      order.id,
      new Date(order.created_at).toLocaleString("pt-BR"),
      order.customer_name,
      order.customer_email,
      order.customer_phone,
      order.customer_cpf,
      order.zip_code,
      order.street,
      order.number,
      order.complement,
      order.neighborhood,
      order.city,
      order.state,
      order.quantity,
      order.source === "manual" ? "Não se aplica" : money(order.unit_price),
      order.source === "manual" ? "Não se aplica" : money(order.shipping_price),
      order.source === "manual" ? "Não se aplica" : money(order.total),
      order.source === "manual" ? "Envio manual" : order.payment_status,
      order.payment_method,
      order.shipping_status,
      order.shipping_service_name,
      order.tracking_code,
      order.tracking_url,
    ]);

    const escapeCsv = (value: unknown) => {
      let text = String(value ?? "");

      if (/^[=+\-@]/.test(text)) text = `'${text}`;

      return `"${text.replace(/"/g, '""')}"`;
    };

    const csv = [
      headers.map(escapeCsv).join(";"),
      ...rows.map((row) => row.map(escapeCsv).join(";")),
    ].join("\r\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `pedidos-intimus-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // INDICADORES FINANCEIROS CONTINUAM USANDO SOMENTE ORDERS
  const paidOrders = orders.filter(
    (order) => order.payment_status === "paid"
  );

  const pendingOrders = orders.filter(
    (order) => order.payment_status === "pending"
  );

  const revenue = paidOrders.reduce(
    (sum, order) => sum + order.total,
    0
  );

  // CARREGAMENTO
  if (accessState === "loading" || accessState === "checking") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0b0b0b] text-white">
        <div className="text-center">
          <RefreshCw
            size={22}
            className="mx-auto mb-4 animate-spin text-white/50"
          />
          <p className="text-sm text-white/50">
            Verificando acesso...
          </p>
          <a
            href="/"
            className="mt-6 inline-block text-xs text-white/45 underline underline-offset-4 hover:text-white"
          >
            Voltar para a loja
          </a>
        </div>
      </div>
    );
  }

  // LOGIN
  if (accessState !== "authorized") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0b0b0b] px-5 text-white">
        <div className="w-full max-w-[380px]">
          <div className="mb-10 text-center">
            <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04]">
              <LockKeyhole size={20} strokeWidth={1.5} />
            </div>

            <a
              href="/"
              className="text-[10px] uppercase tracking-[0.25em] text-white/40"
              aria-label="Intimus — voltar para a loja"
            >
              INTIMUS
            </a>

            <h1 className="mt-3 text-2xl font-medium tracking-tight">
              Painel administrativo
            </h1>

            <p className="mt-2 text-sm text-white/40">
              Entre com sua conta autorizada.
            </p>
          </div>

          {accessState === "error" && (
            <div className="mb-5 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-300">
              {authMessage}
              <button
                type="button"
                onClick={() => {
                  setAuthMessage("");
                  setAccessState("checking");
                  setUserId(null);
                  supabase.auth.getSession().then(({ data }) => {
                    setUserId(data.session?.user?.id ?? null);
                  });
                }}
                className="ml-2 underline underline-offset-2"
              >
                Tentar novamente
              </button>
            </div>
          )}

          {authMessage && accessState !== "error" && (
            <div className="mb-5 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-300">
              {authMessage}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="admin-email"
                className="mb-2 block text-xs text-white/60"
              >
                E-mail
              </label>

              <div className="flex items-center gap-3 rounded-lg border border-white/10 bg-white/[0.03] px-4">
                <input
                  id="admin-email"
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="seu@email.com"
                  required
                  className="h-12 w-full bg-transparent text-sm text-white outline-none placeholder:text-white/25"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="mb-2 block text-xs text-white/60"
              >
                Senha
              </label>

              <div className="flex items-center gap-3 rounded-lg border border-white/10 bg-white/[0.03] px-4">
                <LockKeyhole size={16} className="text-white/30" />
                <input
                  id="admin-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Sua senha"
                  required
                  className="h-12 w-full bg-transparent text-sm text-white outline-none placeholder:text-white/25"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loggingIn}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-white text-sm font-medium text-black transition hover:bg-white/85 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loggingIn && (
                <RefreshCw size={15} className="animate-spin" />
              )}
              {loggingIn ? "Entrando..." : "Entrar no painel"}
            </button>
          </form>

          <p className="mt-8 text-center text-[10px] text-white/25">
            Acesso restrito a administradores autorizados.
          </p>
        </div>
      </div>
    );
  }

  // PAINEL ADMINISTRATIVO
  return (
    <div className="min-h-screen bg-[#0b0b0b] text-white lg:flex">
      <AdminSidebar
        activeSection={activeSection}
        setActiveSection={setActiveSection}
        onLogout={logout}
      />

      <main className="min-w-0 flex-1">
        <header className="flex min-h-20 items-center justify-between gap-4 border-b border-white/10 px-5 md:px-8">
          <div>
            <p className="text-xs text-white/40">
              Instituto Acesso Global
            </p>

            <p className="mt-1 text-sm">
              {activeSection === "dashboard" && "Visão geral"}
              {activeSection === "orders" && "Gestão de pedidos"}
              {activeSection === "shipping" && "Organização de envios"}
              {activeSection === "inventory" && "Controle de estoque"}
              {activeSection === "reports" && "Desempenho comercial"}
            </p>
          </div>

          <button
            type="button"
            onClick={() => refreshAll(true)}
            disabled={refreshing}
            title="Atualizar dados"
            aria-label="Atualizar dados do painel"
            className="flex items-center gap-2 border border-white/10 px-4 py-3 text-sm text-white/70 transition hover:border-white/20 hover:bg-white/[0.04] hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={refreshing ? "animate-spin" : ""}
            />
            <span className="hidden sm:inline">Atualizar</span>
          </button>
        </header>

        <div className="mx-auto max-w-[1500px] p-5 md:p-8">
          {error && (
            <div className="mb-6 border border-red-500/20 bg-red-500/[0.04] p-4 text-sm text-red-300">
              {error}
            </div>
          )}

          {loading ? (
            <div className="py-20 text-center text-white/40">
              Carregando painel...
            </div>
          ) : (
            <>
              {activeSection === "dashboard" && (
                <AdminDashboard
                  totalOrders={orders.length}
                  revenue={revenue}
                  pendingOrders={pendingOrders.length}
                  paidOrders={paidOrders.length}
                  stock={inventory?.current_stock ?? null}
                  minimumStock={inventory?.minimum_stock ?? 5}
                  recentOrders={orders.slice(0, 5)}
                  onOpenOrders={() => setActiveSection("orders")}
                  onOpenInventory={() => setActiveSection("inventory")}
                  orders={orders}
                />
              )}

              {activeSection === "orders" && (
                <AdminOrders
                  orders={ordersForList}
                  onSaveShipping={saveShipping}
                  onMarkAsPaid={markOrderAsPaid}
                  onBulkSaveShipping={saveBulkShipping}
                  onBulkDelete={deletePendingOrders}
                  onExport={exportOrders}
                />
              )}

              {activeSection === "shipping" && (
                <AdminShipping
                  orders={orders}
                  onImportTracking={importBulkTracking}
                />
              )}

              {activeSection === "inventory" && (
                <AdminInventory
                  inventory={inventory}
                  movements={movements}
                  loading={inventoryLoading}
                  onManage={manageInventory}
                />
              )}

              {activeSection === "reports" && (
                <AdminReports orders={orders} />
              )}
            </>
          )}
        </div>

        <footer className="border-t border-white/10 px-5 py-5 text-xs text-white/30 md:px-8">
          Intimus · Painel administrativo · Atualização automática a cada 60 segundos
        </footer>
      </main>
    </div>
  );
}