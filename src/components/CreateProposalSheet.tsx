import { useState } from 'react';
import { ArrowLeft, Calendar, Info, MapPin, ShieldCheck, Users } from 'lucide-react';
import { ALL_SPECIALTIES } from '../data/catalog';
import { ProfessionalProfile, ServiceOfferOption, Specialty } from '../types';
import { calculateSplitFees, formatBRL, formatTeamSelectionLabel } from '../utils/finance';

interface CreateProposalSheetProps {
  target: ProfessionalProfile;
  initialOffer: ServiceOfferOption;
  onCancel: () => void;
  onSubmit: (payload: {
    targetId: string;
    offerLabel: string;
    teamSize: number;
    dateLabel: string;
    timeWindow: string;
    neighborhood: string;
    privateAddress: string;
    specialty: Specialty;
    projectName: string;
    scope: string;
    materialsNote: string;
    dailyRate: number;
  }) => void;
}

export function CreateProposalSheet({
  target,
  initialOffer,
  onCancel,
  onSubmit,
}: CreateProposalSheetProps) {
  const isCompanyFlexible =
    target.kind === 'empresa' &&
    Boolean(target.availableTechnicians) &&
    Boolean(target.perTechnicianRate);
  const maxTechs = target.availableTechnicians ?? 1;
  const perTechRate = target.perTechnicianRate ?? initialOffer.dailyRate;

  const [selectedOfferId, setSelectedOfferId] = useState(initialOffer.id);
  const [techCount, setTechCount] = useState<number>(Math.min(maxTechs, Math.max(1, initialOffer.teamSize)));

  const currentOffer: ServiceOfferOption = isCompanyFlexible
    ? {
        id: `company-${techCount}`,
        label: formatTeamSelectionLabel(techCount, maxTechs),
        teamSize: techCount,
        dailyRate: techCount * perTechRate,
        includes: initialOffer.includes,
      }
    : target.offers.find((o) => o.id === selectedOfferId) ?? initialOffer;

  const [dateLabel, setDateLabel] = useState(target.availableDates[0] ?? 'Hoje');
  const [timeWindow, setTimeWindow] = useState('08:00 às 17:00');
  const [neighborhood, setNeighborhood] = useState('');
  const [privateAddress, setPrivateAddress] = useState('');
  const [specialty, setSpecialty] = useState<Specialty>(target.specialties[0] ?? ALL_SPECIALTIES[0]);
  const [projectName, setProjectName] = useState('');
  const [scope, setScope] = useState('');
  const [materialsNote, setMaterialsNote] = useState('');
  const [dailyRate, setDailyRate] = useState<number>(currentOffer.dailyRate);
  const [formError, setFormError] = useState('');

  const split = calculateSplitFees(dailyRate);

  const handleOfferSwitch = (offer: ServiceOfferOption) => {
    setSelectedOfferId(offer.id);
    setDailyRate(offer.dailyRate);
  };

  const handleTechCountChange = (qty: number) => {
    const clamped = Math.min(maxTechs, Math.max(1, qty));
    setTechCount(clamped);
    setDailyRate(clamped * perTechRate);
  };

  return (
    <div className="flex min-h-full flex-col bg-[#F4F6F8]">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white px-4 safe-top pb-3 lg:px-8 lg:py-3">
        <div className="mx-auto flex w-full max-w-4xl items-center justify-between">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700"
          >
            <ArrowLeft className="h-4.5 w-4.5" />
            Voltar
          </button>
          <span className="font-display text-sm font-bold text-slate-900 lg:text-base">
            Propor Diária / Parceria
          </span>
          <span className="w-12" />
        </div>
      </header>

      <div className="mx-auto w-full max-w-4xl flex-1 space-y-3.5 p-4 pb-28 lg:px-8 lg:py-6">
        {/* Target Summary */}
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5">
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl font-display text-sm font-bold text-white"
            style={{ backgroundColor: target.avatarBg }}
          >
            {target.avatarInitials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
              Você está propondo para
            </p>
            <p className="truncate font-display text-sm font-bold text-slate-900">{target.name}</p>
            <p className="text-[11px] text-slate-500">
              {target.neighborhood} · ★ {target.executorScore.rating.toFixed(1)} como executor
            </p>
          </div>
        </div>

        {/* Flexible team quantity selector for Companies OR multiple offer selector */}
        {isCompanyFlexible ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold text-slate-800">
                Quantos técnicos da empresa contratar?
              </label>
              <span className="text-[11px] font-semibold text-blue-700 tabular-nums">
                {formatBRL(perTechRate)} / técnico
              </span>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {Array.from({ length: maxTechs }, (_, i) => i + 1).map((qty) => (
                <button
                  key={qty}
                  type="button"
                  onClick={() => handleTechCountChange(qty)}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold tabular-nums transition ${
                    techCount === qty
                      ? 'border-[#0F2942] bg-[#0F2942] text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  {qty === 1 ? '1 técnico' : qty === 2 ? 'Dupla (2)' : qty === 3 ? 'Trio (3)' : `${qty} técnicos`}
                </button>
              ))}
              {maxTechs > 1 && (
                <button
                  type="button"
                  onClick={() => handleTechCountChange(maxTechs)}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                    techCount === maxTechs
                      ? 'border-blue-700 bg-blue-700 text-white'
                      : 'border-blue-200 bg-blue-50 text-blue-800'
                  }`}
                >
                  Equipe inteira ({maxTechs})
                </button>
              )}
            </div>
            <p className="mt-2 text-[11px] text-slate-500 tabular-nums">
              Selecionado: <strong className="text-slate-800">{currentOffer.label}</strong> (base{' '}
              {techCount} × {formatBRL(perTechRate)} = {formatBRL(techCount * perTechRate)} — você
              pode negociar o valor abaixo).
            </p>
          </div>
        ) : (
          target.offers.length > 1 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <label className="block text-xs font-bold text-slate-800">
                Formato da Contratação
              </label>
              <div className="mt-2 space-y-2">
                {target.offers.map((o) => {
                  const active = o.id === currentOffer.id;
                  return (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => handleOfferSwitch(o)}
                      className={`flex w-full items-center justify-between rounded-xl border p-2.5 text-left text-xs ${
                        active
                          ? 'border-[#0F2942] bg-[#0F2942]/[0.04] font-bold text-[#0F2942]'
                          : 'border-slate-200 text-slate-700'
                      }`}
                    >
                      <span className="flex items-center gap-1.5">
                        {o.teamSize > 1 && <Users className="h-3.5 w-3.5 text-blue-700" />}
                        {o.label}
                      </span>
                      <span className="tabular-nums">{formatBRL(o.dailyRate)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )
        )}

        {/* Date, Specialty, Neighborhood */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="flex items-center gap-1 text-xs font-semibold text-slate-700">
                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                Data do Serviço
              </label>
              <select
                value={dateLabel}
                onChange={(e) => setDateLabel(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-900"
              >
                {['Hoje (Qui, 14/05)', 'Amanhã (Sex, 15/05)', 'Sáb, 16/05', 'Seg, 18/05'].map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Horário</label>
              <input
                type="text"
                value={timeWindow}
                onChange={(e) => setTimeWindow(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs tabular-nums text-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Especialidade</label>
              <select
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value as Specialty)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-900"
              >
                {ALL_SPECIALTIES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="flex items-center gap-1 text-xs font-semibold text-slate-700">
                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                Bairro (São Luís)
              </label>
              <input
                type="text"
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs text-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Endereço exato da obra (privado — só libera após custódia)
            </label>
            <input
              type="text"
              value={privateAddress}
              onChange={(e) => setPrivateAddress(e.target.value)}
              placeholder="Rua, número, condomínio ou galpão"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Vincular a uma Obra (opcional — ideal para montar equipe)
            </label>
            <input
              type="text"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="Ex: Obra Galpão Cohama"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Resumo do Escopo</label>
            <textarea
              rows={2}
              value={scope}
              onChange={(e) => setScope(e.target.value)}
              placeholder="Descreva o serviço (ex: instalação de 8 câmeras IP + passagem de cabo)"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Material, Escada & Apoio no Local
            </label>
            <input
              type="text"
              value={materialsNote}
              onChange={(e) => setMaterialsNote(e.target.value)}
              placeholder="Ex: Material no local, levar escada e furadeira"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400"
            />
          </div>
        </div>

        {/* Negotiable Daily Rate + Transparent 5% / 5% Split */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-slate-900">
              Valor da Diária Proposta (R$)
            </label>
            <span className="text-[11px] text-slate-500">Você pode negociar</span>
          </div>

          <div className="mt-2.5 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDailyRate((v) => Math.max(40, v - 20))}
              className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-100"
            >
              -20
            </button>
            <div className="relative flex-1">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm font-bold text-slate-400">
                R$
              </span>
              <input
                type="number"
                min={20}
                step={10}
                value={dailyRate}
                onChange={(e) => setDailyRate(Math.max(0, Number(e.target.value)))}
                className="w-full rounded-xl border border-[#0F2942] bg-white py-2.5 pr-3 pl-10 text-center font-display text-lg font-extrabold text-[#0F2942] tabular-nums focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => setDailyRate((v) => v + 20)}
              className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-100"
            >
              +20
            </button>
          </div>

          {/* Transparent Split Breakdown Box */}
          <div className="mt-3.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-1.5 tabular-nums">
            <div className="flex items-center justify-between text-slate-600">
              <span>Diária negociada</span>
              <span className="font-semibold text-slate-900">{formatBRL(split.dailyRate)}</span>
            </div>
            <div className="flex items-center justify-between text-slate-600">
              <span>Taxa de serviço contratante (5%)</span>
              <span className="font-semibold text-slate-900">+ {formatBRL(split.contractorFee)}</span>
            </div>
            <div className="flex items-center justify-between border-t border-slate-200 pt-1.5 text-sm font-extrabold text-[#0F2942]">
              <span>Total a pagar (em custódia)</span>
              <span>{formatBRL(split.contractorTotal)}</span>
            </div>
            <p className="flex items-start gap-1.5 pt-1 text-[11px] text-slate-500 leading-snug">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
              <span>
                Comissão dividida 5% / 5%: o executor recebe{' '}
                <strong className="text-emerald-700">{formatBRL(split.executorNet)}</strong> líquidos
                (descontando 5% de {formatBRL(split.dailyRate)}).
              </span>
            </p>
          </div>
        </div>
      </div>

      <div className="sticky bottom-0 z-20 border-t border-slate-200 bg-white p-4 safe-bottom">
        <div className="mx-auto w-full max-w-4xl space-y-2 lg:px-4">
        {formError && (
          <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {formError}
          </p>
        )}
        <button
          type="button"
          onClick={() => {
            if (!neighborhood.trim() || !scope.trim()) {
              setFormError('Informe o bairro e um breve resumo do escopo antes de enviar.');
              return;
            }
            setFormError('');
            onSubmit({
              targetId: target.id,
              offerLabel: currentOffer.label,
              teamSize: currentOffer.teamSize,
              dateLabel,
              timeWindow,
              neighborhood: neighborhood.trim(),
              privateAddress: privateAddress.trim(),
              specialty,
              projectName,
              scope: scope.trim(),
              materialsNote: materialsNote.trim(),
              dailyRate,
            });
          }}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#EA580C] py-3.5 text-sm font-bold text-white shadow-xs hover:bg-[#C2410C] active:scale-[0.99] transition"
        >
          <ShieldCheck className="h-4.5 w-4.5" />
          Enviar Proposta ({formatBRL(split.dailyRate)})
        </button>
        </div>
      </div>
    </div>
  );
}
