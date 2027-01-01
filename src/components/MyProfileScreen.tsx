import { useState } from 'react';
import {
  BadgeCheck,
  Briefcase,
  ChevronRight,
  Edit3,
  Eye,
  Heart,
  LogOut,
  Star,
  Wrench,
  X,
} from 'lucide-react';
import { ProfessionalProfile } from '../types';
import { formatBRL } from '../utils/finance';
import { RolePill } from './BottomNav';

interface MyProfileScreenProps {
  currentUser: ProfessionalProfile;
  favorites: ProfessionalProfile[];
  onPreviewPublicProfile: () => void;
  onUpdateBaseRate: (newRate: number, availableTechs?: number) => void;
  onOpenFavoriteProfile: (profileId: string) => void;
  onSignOut: () => void;
}

export function MyProfileScreen({
  currentUser,
  favorites,
  onPreviewPublicProfile,
  onUpdateBaseRate,
  onOpenFavoriteProfile,
  onSignOut,
}: MyProfileScreenProps) {
  const [editingRate, setEditingRate] = useState(false);
  const [rateDraft, setRateDraft] = useState(
    currentUser.perTechnicianRate ?? currentUser.offers[0].dailyRate
  );
  const [techsDraft, setTechsDraft] = useState(currentUser.availableTechnicians ?? 1);

  return (
    <div className="flex flex-col pb-6">
      <header className="border-b border-slate-200 bg-white px-4 safe-top pb-4 lg:px-8 lg:py-6">
        <div className="mx-auto flex w-full max-w-6xl items-start gap-3.5">
          <div
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl font-display text-lg font-extrabold text-white"
            style={{ backgroundColor: currentUser.avatarBg }}
          >
            {currentUser.avatarInitials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <h1 className="truncate font-display text-base font-extrabold text-slate-900">
                {currentUser.name}
              </h1>
              <BadgeCheck className="h-4 w-4 shrink-0 text-emerald-600" />
            </div>
            <div className="mt-1 flex items-center gap-1.5">
              <RolePill kind={currentUser.kind} />
              <span className="text-[11px] text-slate-500">{currentUser.documentLabel}</span>
            </div>
            <button
              type="button"
              onClick={onPreviewPublicProfile}
              className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-[#0F2942] underline"
            >
              <Eye className="h-3.5 w-3.5" />
              Ver como outros veem meu perfil
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-6xl space-y-4 p-4 lg:grid lg:grid-cols-12 lg:items-start lg:gap-6 lg:space-y-0 lg:px-8 lg:py-6">
        <div className="space-y-4 lg:col-span-5">
          {/* Dual Reputation Summary */}
        <section className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
            <p className="flex items-center gap-1 text-[11px] font-bold text-[#0F2942]">
              <Wrench className="h-3.5 w-3.5 text-[#EA580C]" />
              Executor
            </p>
            <p className="mt-1 flex items-center gap-1 font-display text-xl font-extrabold text-slate-900 tabular-nums">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              {currentUser.executorScore.rating.toFixed(1)}
            </p>
            <p className="text-[11px] text-slate-500">
              {currentUser.executorScore.completedJobs} serviços concluídos
            </p>
          </div>

          <div className="rounded-2xl border border-blue-200 bg-white p-3.5">
            <p className="flex items-center gap-1 text-[11px] font-bold text-blue-900">
              <Briefcase className="h-3.5 w-3.5 text-blue-700" />
              Contratante
            </p>
            <p className="mt-1 flex items-center gap-1 font-display text-xl font-extrabold text-slate-900 tabular-nums">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              {currentUser.contractorScore.rating.toFixed(1)}
            </p>
            <p className="text-[11px] text-slate-500">
              {currentUser.contractorScore.hiredJobs} contratações pagas
            </p>
          </div>
        </section>

        {/* Daily Rate / Offer Quick Editor */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {currentUser.kind === 'empresa'
                  ? 'Equipe & Diária por Técnico'
                  : 'Oferta Principal Ativa'}
              </p>
              <p className="mt-0.5 text-sm font-bold text-slate-900">
                {currentUser.kind === 'empresa'
                  ? `${currentUser.availableTechnicians ?? 1} ${
                      (currentUser.availableTechnicians ?? 1) === 1
                        ? 'técnico disponível'
                        : 'técnicos disponíveis'
                    }`
                  : currentUser.offers[0].label}
              </p>
              <p className="font-display text-lg font-extrabold text-[#0F2942] tabular-nums">
                {formatBRL(currentUser.perTechnicianRate ?? currentUser.offers[0].dailyRate)}
                <span className="ml-1 text-xs font-normal text-slate-500">
                  {currentUser.kind === 'empresa' ? '/ técnico · dia' : '/ dia'}
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setRateDraft(currentUser.perTechnicianRate ?? currentUser.offers[0].dailyRate);
                setTechsDraft(currentUser.availableTechnicians ?? 1);
                setEditingRate(true);
              }}
              className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Alterar
            </button>
          </div>
        </section>
        </div>

        <div className="space-y-4 lg:col-span-7">
        {/* Specialties, Segments & Certificates Summary */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Áreas, Segmentos & Certificados
          </p>
          <div className="flex flex-wrap gap-1.5">
            {currentUser.specialties.map((s) => (
              <span
                key={s}
                className="rounded-md bg-[#0F2942]/[0.07] px-2 py-0.5 text-[11px] font-semibold text-[#0F2942]"
              >
                {s}
              </span>
            ))}
            {currentUser.segments?.map((seg) => (
              <span
                key={seg}
                className="rounded-md bg-blue-50 border border-blue-200/70 px-2 py-0.5 text-[11px] font-semibold text-blue-700"
              >
                {seg}
              </span>
            ))}
          </div>
          {currentUser.certificates && currentUser.certificates.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100">
              {currentUser.certificates.map((c) => (
                <span
                  key={c.id}
                  className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-bold text-emerald-800"
                >
                  <BadgeCheck className="h-3 w-3 text-emerald-600" />
                  {c.code}
                </span>
              ))}
            </div>
          )}
          {currentUser.badges.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100">
              {currentUser.badges
                .filter((b) => !currentUser.certificates?.some((c) => c.code === b))
                .map((b) => (
                  <span
                    key={b}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                  >
                    {b}
                  </span>
                ))}
            </div>
          )}
        </section>

        {/* Favorites / Recurring Partners (Screen 14) */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
              <Heart className="h-3.5 w-3.5 fill-rose-500 text-rose-500" />
              Parceiros Favoritos ({favorites.length})
            </h2>
          </div>

          {favorites.length === 0 ? (
            <p className="mt-2 text-xs text-slate-500">
              Toque no coração no perfil de qualquer técnico ou empresa para recontratar rápido.
            </p>
          ) : (
            <div className="mt-2.5 space-y-2">
              {favorites.map((fav) => (
                <button
                  key={fav.id}
                  type="button"
                  onClick={() => onOpenFavoriteProfile(fav.id)}
                  className="flex w-full items-center justify-between rounded-xl border border-slate-200 p-3 text-left hover:bg-slate-50"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg font-display text-xs font-bold text-white"
                      style={{ backgroundColor: fav.avatarBg }}
                    >
                      {fav.avatarInitials}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900">{fav.name}</p>
                      <p className="text-[11px] text-emerald-700 font-medium">
                        {fav.availableSlotsLabel} · {formatBRL(fav.offers[0].dailyRate)}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Account Session Sign Out */}
        <section className="rounded-2xl border border-slate-200 bg-white p-2 lg:hidden">
          <button
            type="button"
            onClick={onSignOut}
            className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-50 transition"
          >
            <span className="flex items-center gap-2">
              <LogOut className="h-4 w-4" />
              Sair da conta
            </span>
            <ChevronRight className="h-4 w-4 text-rose-400" />
          </button>
        </section>
        </div>
      </div>

      {/* Edit Rate Modal */}
      {editingRate && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 sm:items-center sm:p-4">
          <div className="w-full max-w-[430px] rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900">
                {currentUser.kind === 'empresa'
                  ? 'Equipe & Diária por Técnico'
                  : 'Ajustar Diária Base'}
              </h3>
              <button
                type="button"
                aria-label="Fechar"
                onClick={() => setEditingRate(false)}
                className="rounded-lg p-1 text-slate-400"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {currentUser.kind === 'empresa' && (
              <div className="mt-4">
                <label className="block text-xs font-semibold text-slate-700">
                  Quantos técnicos disponíveis na equipe?
                </label>
                <div className="mt-1.5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTechsDraft((n) => Math.max(1, n - 1))}
                    className="rounded-xl border border-slate-300 px-4 py-2.5 text-base font-bold text-slate-700"
                  >
                    −
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={15}
                    value={techsDraft}
                    onChange={(e) => setTechsDraft(Math.max(1, Math.min(15, Number(e.target.value))))}
                    className="flex-1 rounded-xl border border-[#0F2942] py-2.5 text-center font-display text-xl font-extrabold text-[#0F2942] tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => setTechsDraft((n) => Math.min(15, n + 1))}
                    className="rounded-xl border border-slate-300 px-4 py-2.5 text-base font-bold text-slate-700"
                  >
                    +
                  </button>
                </div>
              </div>
            )}
            <div className="mt-4">
              <label className="block text-xs font-semibold text-slate-700">
                {currentUser.kind === 'empresa'
                  ? 'Valor da diária por cada técnico (R$)'
                  : 'Valor da diária base (R$)'}
              </label>
              <input
                type="number"
                value={rateDraft}
                onChange={(e) => setRateDraft(Math.max(40, Number(e.target.value)))}
                className="mt-1.5 w-full rounded-xl border border-[#0F2942] py-3 text-center font-display text-2xl font-extrabold text-[#0F2942] tabular-nums"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                onUpdateBaseRate(rateDraft, currentUser.kind === 'empresa' ? techsDraft : undefined);
                setEditingRate(false);
              }}
              className="mt-4 w-full rounded-xl bg-[#EA580C] py-3 text-sm font-bold text-white"
            >
              Salvar Alterações
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
