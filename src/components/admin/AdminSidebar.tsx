
import {
  LayoutDashboard,
  ShoppingBag,
  Boxes,
  ChartNoAxesCombined,
  LogOut,
  BookOpen,
  Package,
} from "lucide-react";

export type AdminSection =
  | "dashboard"
  | "orders"
  | "shipping"
  | "inventory"
  | "reports";

type Props = {
  activeSection: AdminSection;
  setActiveSection: (section: AdminSection) => void;
  onLogout: () => void;
};

export default function AdminSidebar({
  activeSection,
  setActiveSection,
  onLogout,
}: Props) {
  const menu = [
    { id: "dashboard" as const, label: "Dashboard", icon: LayoutDashboard },
    { id: "orders" as const, label: "Pedidos", icon: ShoppingBag },
    { id: "shipping" as const, label: "Expedição", icon: Package },
    { id: "inventory" as const, label: "Estoque", icon: Boxes },
    { id: "reports" as const, label: "Relatórios", icon: ChartNoAxesCombined },
  ];

  return (
    <aside className="w-full lg:w-64 lg:min-h-screen bg-[#101010] border-b lg:border-b-0 lg:border-r border-white/10 flex flex-col shrink-0">
      <div className="p-6 border-b border-white/10">
        <a
          href="/"
          aria-label="Intimus — página inicial"
          className="flex items-center gap-3 text-white transition hover:text-white/75"
        >
          <BookOpen size={24} className="text-white" />
          <div>
            <h1 className="font-semibold tracking-wide">INTIMUS</h1>
            <p className="text-[10px] text-white/40 tracking-[0.2em] uppercase">
              Administração
            </p>
          </div>
        </a>
      </div>

      <nav className="p-3 flex flex-row lg:flex-col gap-2 overflow-x-auto">
        {menu.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;

          return (
            <button
              key={item.id}
              onClick={() => setActiveSection(item.id)}
              className={`flex items-center gap-3 px-4 py-3 text-sm rounded-md transition whitespace-nowrap ${
                active
                  ? "bg-white text-black"
                  : "text-white/55 hover:text-white hover:bg-white/5"
              }`}
            >
              <Icon size={18} />
              {item.label}
            </button>
          );
        })}
      </nav>

      <div className="mt-auto p-3 hidden lg:block">
        <button
          onClick={onLogout}
          className="w-full flex items-center gap-3 px-4 py-3 text-sm text-white/50 hover:text-white hover:bg-white/5 rounded-md"
        >
          <LogOut size={18} />
          Sair do painel
        </button>
      </div>

      <div className="p-3 lg:hidden">
        <button
          onClick={onLogout}
          className="flex items-center gap-2 px-4 py-2 text-xs text-white/50 hover:text-white"
        >
          <LogOut size={15} />
          Sair
        </button>
      </div>
    </aside>
  );
}
