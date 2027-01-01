import {
  CalendarCheck2,
  Compass,
  LogOut,
  MessageSquareText,
  ShieldCheck,
  UserCircle2,
  Wallet,
} from 'lucide-react';
import { MainTab, ProfessionalProfile } from '../types';
import { RolePill } from './BottomNav';

interface DesktopSidebarProps {
  activeTab: MainTab;
  onChange: (tab: MainTab) => void;
  currentUser: ProfessionalProfile;
  pendingNegotiations: number;
  activeOrders: number;
  onSignOut: () => void;
}

export function DesktopSidebar({
  activeTab,
  onChange,
  currentUser,
  pendingNegotiations,
  activeOrders,
  onSignOut,
}: DesktopSidebarProps) {
  const items: {
    id: MainTab;
    label: string;
    icon: typeof Compass;
    badge?: number;
  }[] = [
    { id: 'explorar', label: 'Explorar Disponíveis', icon: Compass },
    { id: 'agenda', label: 'Agenda & OS', icon: CalendarCheck2, badge: activeOrders },
    {
      id: 'negociacoes',
      label: 'Negociações',
      icon: MessageSquareText,
      badge: pendingNegotiations,
    },
    { id: 'carteira', label: 'Carteira & Custódia', icon: Wallet },
    { id: 'perfil', label: 'Meu Perfil', icon: UserCircle2 },
  ];

  return (
    <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col bg-[#0F2942] text-white border-r border-slate-800">
      {/* Brand */}
      <div className="flex items-center gap-3 px-5 py-6 border-b border-white/10">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 border border-white/15">
          <ShieldCheck className="h-5 w-5 text-[#EA580C]" />
        </div>
        <div>
          <p className="font-display text-lg font-extrabold leading-none tracking-tight">
            SLZ Service
          </p>
          <p className="mt-1 text-[11px] text-slate-300">Segurança Eletrônica · SLZ</p>
        </div>
      </div>

      {/* Primary Nav */}
      <nav aria-label="Navegação desktop" className="flex-1 space-y-1 px-3 py-4">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChange(item.id)}
              className={`group flex w-full items-center justify-between rounded-xl px-3.5 py-3 text-sm font-semibold transition ${
                isActive
                  ? 'bg-white/12 text-white shadow-2xs ring-1 ring-white/10'
                  : 'text-slate-300 hover:bg-white/6 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon
                  className={`h-4.5 w-4.5 ${
                    isActive ? 'text-[#EA580C]' : 'text-slate-400 group-hover:text-white'
                  }`}
                />
                {item.label}
              </span>
              {item.badge !== undefined && item.badge > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#EA580C] px-1.5 text-[11px] font-bold text-white tabular-nums">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Commission Reminder Pill */}
      <div className="mx-3 mb-3 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-[11px] text-slate-300">
        <p className="font-bold text-white">Intermediação Transparente</p>
        <p className="mt-0.5 tabular-nums">Taxa fixa 5% / 5% · Custódia protegida</p>
      </div>

      {/* Current User Footer */}
      <div className="border-t border-white/10 p-3.5">
        <div className="flex items-center gap-2.5">
          <div
            className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-display text-xs font-extrabold text-white ring-1 ring-white/20"
            style={{ backgroundColor: currentUser.avatarBg }}
          >
            {currentUser.avatarInitials}
            <span
              className={`absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border-2 border-[#0F2942] ${
                currentUser.availableToday ? 'bg-emerald-400' : 'bg-slate-400'
              }`}
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-white">{currentUser.name}</p>
            <div className="mt-0.5 flex items-center gap-1.5">
              <RolePill kind={currentUser.kind} />
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/5 py-2 text-xs font-semibold text-slate-300 hover:bg-white/10 hover:text-white transition"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sair da conta
        </button>
      </div>
    </aside>
  );
}
