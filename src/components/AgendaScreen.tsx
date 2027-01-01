import { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  ChevronRight,
  FolderKanban,
  MapPin,
  Power,
  Users,
} from 'lucide-react';
import { ProfessionalProfile, ServiceOrder } from '../types';
import { calculateSplitFees, formatBRL } from '../utils/finance';

interface AgendaScreenProps {
  currentUser: ProfessionalProfile;
  profiles: ProfessionalProfile[];
  orders: ServiceOrder[];
  onToggleAvailabilityToday: () => void;
  onToggleAvailableDate: (dateLabel: string) => void;
  onUpdateCompanyAvailability: (availableTechnicians: number, perTechnicianRate: number) => void;
  onOpenOrder: (orderId: string) => void;
  onGoExplore: () => void;
}

const WEEK_DAYS = [
  { key: 'Hoje', day: 'Qui', num: '14' },
  { key: 'Amanhã', day: 'Sex', num: '15' },
  { key: 'Sáb 16/05', day: 'Sáb', num: '16' },
  { key: 'Dom 17/05', day: 'Dom', num: '17' },
  { key: 'Seg 18/05', day: 'Seg', num: '18' },
  { key: 'Ter 19/05', day: 'Ter', num: '19' },
];

export function AgendaScreen({
  currentUser,
  profiles,
  orders,
  onToggleAvailabilityToday,
  onToggleAvailableDate,
  onUpdateCompanyAvailability,
  onOpenOrder,
  onGoExplore,
}: AgendaScreenProps) {
  const [roleFilter, setRoleFilter] = useState<'todos' | 'executar' | 'contratei'>('todos');

  const myOrders = orders.filter(
    (o) => o.contractorId === currentUser.id || o.executorId === currentUser.id
  );

  const visibleOrders = myOrders.filter((o) => {
    if (roleFilter === 'executar') return o.executorId === currentUser.id;
    if (roleFilter === 'contratei') return o.contractorId === currentUser.id;
    return true;
  });

  const statusBadge = (status: ServiceOrder['status']) => {
    switch (status) {
      case 'confirmado':
        return { label: 'Confirmado · Custódia OK', cls: 'bg-blue-50 text-blue-700' };
      case 'a_caminho':
        return { label: 'A caminho', cls: 'bg-amber-50 text-amber-800' };
      case 'checkin_feito':
        return { label: 'Check-in feito · Em campo', cls: 'bg-orange-100 text-[#C2410C]' };
      case 'fotos_enviadas':
        return { label: 'Fotos enviadas · Aguardando liberação', cls: 'bg-purple-100 text-purple-800' };
      case 'concluido':
        return { label: 'Concluído & Pago', cls: 'bg-emerald-100 text-emerald-800' };
      case 'em_mediacao':
        return { label: 'Em mediação', cls: 'bg-rose-100 text-rose-700' };
    }
  };

  return (
    <div className="flex flex-col pb-6">
      <header className="relative z-20 border-b border-slate-200 bg-white px-4 safe-top pb-3 lg:sticky lg:top-0 lg:px-8 lg:py-4">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-lg font-extrabold text-[#0F2942] lg:text-xl">
              Agenda & Disponibilidade
            </h1>
            <p className="text-xs text-slate-500">
              Controle seus dias livres e acompanhe obras em campo.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoExplore}
            className="shrink-0 whitespace-nowrap rounded-xl bg-[#0F2942] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#163A5C]"
          >
            + Contratar
          </button>
        </div>
      </header>

      <div className="mx-auto w-full max-w-6xl space-y-4 p-4 lg:grid lg:grid-cols-12 lg:items-start lg:gap-6 lg:space-y-0 lg:px-8 lg:py-6">
        {/* Live Availability Control Card */}
        <section
          className={`rounded-2xl border p-4 transition lg:col-span-5 lg:p-5 ${
            currentUser.availableToday
              ? 'border-emerald-300 bg-emerald-50/50'
              : 'border-slate-200 bg-white'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    currentUser.availableToday ? 'bg-emerald-500' : 'bg-slate-400'
                  }`}
                />
                <p className="font-display text-sm font-extrabold text-slate-900">
                  {currentUser.availableToday ? 'Disponível Hoje nas Buscas' : 'Pausado Hoje'}
                </p>
              </div>
              <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
                {currentUser.availableToday
                  ? currentUser.kind === 'empresa' && currentUser.availableTechnicians
                    ? `${currentUser.availableTechnicians} ${
                        currentUser.availableTechnicians === 1 ? 'técnico livre' : 'técnicos livres'
                      } · ${formatBRL(
                        currentUser.perTechnicianRate ?? currentUser.offers[0].dailyRate
                      )} / técnico`
                    : `${currentUser.availableSlotsLabel} · Diária base ${formatBRL(
                        currentUser.offers[0].dailyRate
                      )}`
                  : 'Ative para receber propostas de empresas e técnicos.'}
              </p>
            </div>

            <button
              type="button"
              onClick={onToggleAvailabilityToday}
              className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-bold shadow-xs transition ${
                currentUser.availableToday
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
              }`}
            >
              <Power className="h-3.5 w-3.5" />
              {currentUser.availableToday ? 'ATIVO' : 'OFF'}
            </button>
          </div>

          {/* If Company: configure how many technicians are free today + rate per technician */}
          {currentUser.kind === 'empresa' && currentUser.availableToday && (
            <div className="mt-3 border-t border-emerald-200/80 pt-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-1 text-[11px] font-bold text-emerald-900">
                  <Users className="h-3.5 w-3.5" />
                  Técnicos disponíveis hoje
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Diminuir técnicos disponíveis"
                    onClick={() =>
                      onUpdateCompanyAvailability(
                        Math.max(1, (currentUser.availableTechnicians ?? 1) - 1),
                        currentUser.perTechnicianRate ?? currentUser.offers[0].dailyRate
                      )
                    }
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-300 bg-white text-sm font-bold text-[#0F2942] hover:bg-emerald-50"
                  >
                    −
                  </button>
                  <span className="min-w-6 text-center font-display text-sm font-extrabold text-[#0F2942] tabular-nums">
                    {currentUser.availableTechnicians ?? 1}
                  </span>
                  <button
                    type="button"
                    aria-label="Aumentar técnicos disponíveis"
                    onClick={() =>
                      onUpdateCompanyAvailability(
                        Math.min(15, (currentUser.availableTechnicians ?? 1) + 1),
                        currentUser.perTechnicianRate ?? currentUser.offers[0].dailyRate
                      )
                    }
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-300 bg-white text-sm font-bold text-[#0F2942] hover:bg-emerald-50"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-white/90 border border-emerald-200 px-3 py-2 text-[11px] tabular-nums">
                <span className="text-slate-600">
                  Diária por técnico:{' '}
                  <strong className="text-[#0F2942]">
                    {formatBRL(currentUser.perTechnicianRate ?? currentUser.offers[0].dailyRate)}
                  </strong>
                </span>
                <span className="font-bold text-emerald-800">
                  Equipe inteira:{' '}
                  {formatBRL(
                    (currentUser.availableTechnicians ?? 1) *
                      (currentUser.perTechnicianRate ?? currentUser.offers[0].dailyRate)
                  )}
                </span>
              </div>

              <p className="text-[10px] text-emerald-900/80">
                Contratantes podem escolher de 1 até {currentUser.availableTechnicians ?? 1} técnicos
                (ou a equipe inteira).
              </p>
            </div>
          )}

          {/* Weekly calendar strip */}
          <div className="mt-3.5 border-t border-slate-200/80 pt-3">
            <p className="flex items-center gap-1 text-[11px] font-semibold text-slate-600">
              <Calendar className="h-3.5 w-3.5" />
              Toque nos dias em que você quer ficar disponível:
            </p>
            <div className="mt-2 grid grid-cols-6 gap-1.5">
              {WEEK_DAYS.map((d) => {
                const isFree =
                  d.key === 'Hoje'
                    ? currentUser.availableToday
                    : currentUser.availableDates.includes(d.key);
                return (
                  <button
                    key={d.key}
                    type="button"
                    onClick={() =>
                      d.key === 'Hoje'
                        ? onToggleAvailabilityToday()
                        : onToggleAvailableDate(d.key)
                    }
                    className={`flex flex-col items-center rounded-xl border py-2 text-center transition ${
                      isFree
                        ? 'border-emerald-500 bg-emerald-600 text-white'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    <span className="text-[10px] font-medium opacity-85">{d.day}</span>
                    <span className="font-display text-sm font-extrabold tabular-nums">
                      {d.num}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Active Services / Obras */}
        <section className="lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-extrabold text-slate-900">
              Ordens de Serviço (OS)
            </h2>
          </div>

          <div className="mt-2 grid grid-cols-3 rounded-xl bg-slate-200/70 p-1">
            {[
              { id: 'todos' as const, label: `Todas (${myOrders.length})` },
              {
                id: 'executar' as const,
                label: `Vou Executar (${myOrders.filter((o) => o.executorId === currentUser.id).length})`,
              },
              {
                id: 'contratei' as const,
                label: `Contratei (${myOrders.filter((o) => o.contractorId === currentUser.id).length})`,
              },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRoleFilter(tab.id)}
                className={`rounded-lg py-1.5 text-[11px] font-bold transition ${
                  roleFilter === tab.id ? 'bg-white text-[#0F2942] shadow-xs' : 'text-slate-600'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="mt-3 space-y-3">
            {visibleOrders.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-xs text-slate-500">
                Nenhuma OS confirmada nessa aba ainda.
              </div>
            ) : (
              visibleOrders.map((order) => {
                const iAmContractor = order.contractorId === currentUser.id;
                const partner = profiles.find(
                  (p) => p.id === (iAmContractor ? order.executorId : order.contractorId)
                );
                const badge = statusBadge(order.status);
                const split = calculateSplitFees(order.dailyRate);

                return (
                  <article
                    key={order.id}
                    onClick={() => onOpenOrder(order.id)}
                    className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs transition hover:border-slate-300 active:scale-[0.99]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                          iAmContractor
                            ? 'bg-blue-50 text-blue-700'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {iAmContractor ? (
                          <>
                            <ArrowUpRight className="h-3 w-3" />
                            Contratei
                          </>
                        ) : (
                          <>
                            <ArrowDownLeft className="h-3 w-3" />
                            Vou Executar
                          </>
                        )}
                      </span>
                      <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${badge.cls}`}>
                        {badge.label}
                      </span>
                    </div>

                    {order.projectName && (
                      <div className="mt-2 inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-[#0F2942]">
                        <FolderKanban className="h-3 w-3 text-[#EA580C]" />
                        {order.projectName}
                      </div>
                    )}

                    <h3 className="mt-2 font-display text-sm font-bold text-slate-900">
                      {order.osCode} · {order.specialty}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {iAmContractor ? 'Executor: ' : 'Contratante: '}
                      <strong>{partner?.name}</strong> · {order.offerLabel}
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-500">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" />
                      {order.neighborhood} · {order.dateLabel} · {order.timeWindow}
                    </p>

                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
                      <div className="tabular-nums">
                        <p className="text-[10px] text-slate-500">
                          {iAmContractor ? 'Pago em custódia (+5%)' : 'Líquido a receber (-5%)'}
                        </p>
                        <p
                          className={`font-display text-sm font-extrabold ${
                            iAmContractor ? 'text-[#0F2942]' : 'text-emerald-700'
                          }`}
                        >
                          {iAmContractor
                            ? formatBRL(split.contractorTotal)
                            : formatBRL(split.executorNet)}
                        </p>
                      </div>

                      <span className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white">
                        {order.status === 'concluido' ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                            Detalhes / Avaliar
                          </>
                        ) : iAmContractor ? (
                          'Acompanhar / Liberar'
                        ) : (
                          'Check-in / Fotos'
                        )}
                        <ChevronRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
