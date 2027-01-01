import { Briefcase, CalendarCheck2, Compass, MessageSquareText, UserCircle2, Wallet } from 'lucide-react';
import { MainTab } from '../types';

interface BottomNavProps {
  activeTab: MainTab;
  onChange: (tab: MainTab) => void;
  pendingNegotiations: number;
  activeOrders: number;
}

export function BottomNav({
  activeTab,
  onChange,
  pendingNegotiations,
  activeOrders,
}: BottomNavProps) {
  const items: {
    id: MainTab;
    label: string;
    icon: typeof Compass;
    badge?: number;
  }[] = [
    { id: 'explorar', label: 'Explorar', icon: Compass },
    { id: 'agenda', label: 'Agenda', icon: CalendarCheck2, badge: activeOrders },
    { id: 'negociacoes', label: 'Negociações', icon: MessageSquareText, badge: pendingNegotiations },
    { id: 'carteira', label: 'Carteira', icon: Wallet },
    { id: 'perfil', label: 'Perfil', icon: UserCircle2 },
  ];

  return (
    <nav
      aria-label="Navegação principal"
      className="sticky bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md safe-bottom lg:hidden"
    >
      <div className="grid grid-cols-5 px-1 pt-1.5 pb-1">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChange(item.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 transition-colors ${
                isActive ? 'text-[#0F2942]' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <div className="relative">
                <Icon
                  className={`h-5 w-5 transition-transform ${isActive ? 'scale-105 stroke-[2.4]' : 'stroke-[1.9]'}`}
                />
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#EA580C] px-1 text-[10px] font-bold text-white tabular-nums">
                    {item.badge}
                  </span>
                )}
              </div>
              <span className={`text-[10px] leading-tight ${isActive ? 'font-bold' : 'font-medium'}`}>
                {item.label}
              </span>
              {isActive && (
                <span className="absolute top-0 h-0.5 w-6 rounded-full bg-[#EA580C]" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

export function RolePill({ kind }: { kind: 'autonomo' | 'empresa' }) {
  if (kind === 'empresa') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-blue-700 border border-blue-200/80">
        <Briefcase className="h-2.5 w-2.5" />
        Empresa / Equipe
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-700 border border-slate-200">
      Autônomo
    </span>
  );
}
