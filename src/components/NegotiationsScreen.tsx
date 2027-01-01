import { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  Clock,
  MessageSquareText,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { NegotiationThread, ProfessionalProfile } from '../types';
import { calculateSplitFees, formatBRL } from '../utils/finance';

interface NegotiationsScreenProps {
  threads: NegotiationThread[];
  profiles: ProfessionalProfile[];
  currentUserId: string;
  onOpenThread: (threadId: string) => void;
}

export function NegotiationsScreen({
  threads,
  profiles,
  currentUserId,
  onOpenThread,
}: NegotiationsScreenProps) {
  const [filter, setFilter] = useState<'todas' | 'recebidas' | 'enviadas'>('todas');

  const myThreads = threads.filter(
    (t) => t.contractorId === currentUserId || t.executorId === currentUserId
  );

  const visibleThreads = myThreads.filter((t) => {
    if (filter === 'recebidas') return t.executorId === currentUserId;
    if (filter === 'enviadas') return t.contractorId === currentUserId;
    return true;
  });

  const getStatusMeta = (t: NegotiationThread, iAmContractor: boolean) => {
    switch (t.status) {
      case 'aguardando_executor':
        return iAmContractor
          ? { label: 'Aguardando resposta', cls: 'bg-slate-100 text-slate-700' }
          : { label: 'Nova proposta · Responder', cls: 'bg-orange-100 text-[#C2410C]' };
      case 'aguardando_contratante':
        return iAmContractor
          ? { label: 'Contraproposta recebida', cls: 'bg-orange-100 text-[#C2410C]' }
          : { label: 'Aguardando contratante', cls: 'bg-slate-100 text-slate-700' };
      case 'aceito_aguardando_pagto':
        return iAmContractor
          ? { label: 'Aceito · Pagar em custódia', cls: 'bg-emerald-100 text-emerald-800' }
          : { label: 'Aceito · Aguardando pagto', cls: 'bg-blue-100 text-blue-800' };
      case 'pago_em_custodia':
        return { label: 'Pago · Em custódia', cls: 'bg-emerald-50 text-emerald-700' };
      case 'recusado':
        return { label: 'Encerrada / Recusada', cls: 'bg-rose-50 text-rose-700' };
    }
  };

  return (
    <div className="flex flex-col pb-6">
      <header className="relative z-20 border-b border-slate-200 bg-white px-4 safe-top pb-3 lg:sticky lg:top-0 lg:px-8 lg:py-4">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="font-display text-lg font-extrabold text-[#0F2942] lg:text-xl">
              Negociações & Propostas
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Todas as tratativas de valor com taxa 5% / 5% e custódia protegida.
            </p>
          </div>

          <div className="grid grid-cols-3 rounded-xl bg-slate-100 p-1 lg:w-96">
            {[
              { id: 'todas' as const, label: `Todas (${myThreads.length})` },
              {
                id: 'recebidas' as const,
                label: `Vou Executar (${myThreads.filter((t) => t.executorId === currentUserId).length})`,
              },
              {
                id: 'enviadas' as const,
                label: `Contratando (${myThreads.filter((t) => t.contractorId === currentUserId).length})`,
              },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-lg py-1.5 text-[11px] font-bold transition ${
                  filter === tab.id ? 'bg-white text-[#0F2942] shadow-xs' : 'text-slate-600'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-3 p-4 md:grid-cols-2 lg:gap-4 lg:px-8 lg:py-6">
        {visibleThreads.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <MessageSquareText className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-bold text-slate-800">Nenhuma negociação aqui</p>
            <p className="mt-1 text-xs text-slate-500">
              Vá em Explorar para propor uma diária a um técnico ou equipe parceira.
            </p>
          </div>
        ) : (
          visibleThreads.map((t) => {
            const iAmContractor = t.contractorId === currentUserId;
            const counterpartId = iAmContractor ? t.executorId : t.contractorId;
            const counterpart = profiles.find((p) => p.id === counterpartId);
            if (!counterpart) return null;

            const status = getStatusMeta(t, iAmContractor);
            const split = calculateSplitFees(t.currentDailyRate);
            const lastMsg = t.messages[t.messages.length - 1];
            const relevantRating = iAmContractor
              ? counterpart.executorScore.rating
              : counterpart.contractorScore.rating;

            return (
              <article
                key={t.id}
                onClick={() => onOpenThread(t.id)}
                className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs transition hover:border-slate-300 active:scale-[0.99]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                      iAmContractor
                        ? 'bg-blue-50 text-blue-700 border border-blue-200/70'
                        : 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                    }`}
                  >
                    {iAmContractor ? (
                      <>
                        <ArrowUpRight className="h-3 w-3" />
                        Você está contratando
                      </>
                    ) : (
                      <>
                        <ArrowDownLeft className="h-3 w-3" />
                        Proposta para executar
                      </>
                    )}
                  </span>
                  <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${status.cls}`}>
                    {status.label}
                  </span>
                </div>

                <div className="mt-3 flex items-start gap-3">
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl font-display text-xs font-bold text-white"
                    style={{ backgroundColor: counterpart.avatarBg }}
                  >
                    {counterpart.avatarInitials}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="truncate font-display text-sm font-bold text-slate-900">
                        {counterpart.name}
                      </h2>
                      <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-bold text-slate-800 tabular-nums">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                        {relevantRating.toFixed(1)}
                      </span>
                    </div>
                    <p className="text-[11px] font-medium text-slate-600">
                      {t.osCode} · {t.specialty} · {t.dateLabel}
                    </p>
                    {lastMsg && (
                      <p className="mt-1 line-clamp-1 text-xs text-slate-500">
                        {lastMsg.text}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
                  <div className="tabular-nums">
                    <p className="text-[10px] font-medium text-slate-500">
                      Diária {formatBRL(split.dailyRate)} ·{' '}
                      {iAmContractor ? 'Com taxa 5%:' : 'Líquido (-5%):'}
                    </p>
                    <p
                      className={`font-display text-sm font-extrabold ${
                        iAmContractor ? 'text-[#0F2942]' : 'text-emerald-700'
                      }`}
                    >
                      {iAmContractor
                        ? `${formatBRL(split.contractorTotal)} total`
                        : `${formatBRL(split.executorNet)} a receber`}
                    </p>
                  </div>

                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#0F2942]">
                    {t.status === 'pago_em_custodia' ? (
                      <>
                        <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                        Ver acordo
                      </>
                    ) : (
                      <>
                        <Clock className="h-3.5 w-3.5 text-[#EA580C]" />
                        Abrir sala
                      </>
                    )}
                    <ChevronRight className="h-4 w-4" />
                  </span>
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
