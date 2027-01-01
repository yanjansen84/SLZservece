import { useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Briefcase,
  Building2,
  CheckCircle2,
  Heart,
  MapPin,
  ShieldCheck,
  Star,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { PortfolioItem, ProfessionalProfile, ServiceOfferOption } from '../types';
import { calculateSplitFees, formatBRL, formatTeamSelectionLabel } from '../utils/finance';
import { RolePill } from './BottomNav';

interface ProfileDetailScreenProps {
  profile: ProfessionalProfile;
  isOwnProfile: boolean;
  onBack: () => void;
  onToggleFavorite: (profileId: string) => void;
  onOpenProposal: (profile: ProfessionalProfile, offer: ServiceOfferOption) => void;
  onSelectPartnerProfile: (partnerId: string) => void;
}

export function ProfileDetailScreen({
  profile,
  isOwnProfile,
  onBack,
  onToggleFavorite,
  onOpenProposal,
  onSelectPartnerProfile,
}: ProfileDetailScreenProps) {
  const [activeTab, setActiveTab] = useState<'portfolio' | 'historico' | 'avaliacoes'>('portfolio');
  const [reviewFilter, setReviewFilter] = useState<'todos' | 'executor' | 'contratante'>('todos');
  const [selectedOfferId, setSelectedOfferId] = useState<string>(profile.offers[0].id);
  const [selectedTechCount, setSelectedTechCount] = useState<number>(1);
  const [lightboxItem, setLightboxItem] = useState<PortfolioItem | null>(null);

  const isCompanyWithFlexibleTeam =
    profile.kind === 'empresa' &&
    Boolean(profile.availableTechnicians) &&
    Boolean(profile.perTechnicianRate);

  const maxTechs = profile.availableTechnicians ?? 1;
  const perTechRate = profile.perTechnicianRate ?? profile.offers[0].dailyRate;

  const selectedOffer: ServiceOfferOption = isCompanyWithFlexibleTeam
    ? {
        id: `company-team-${selectedTechCount}`,
        label: formatTeamSelectionLabel(selectedTechCount, maxTechs),
        teamSize: selectedTechCount,
        dailyRate: selectedTechCount * perTechRate,
        includes: profile.offers[0]?.includes ?? 'Equipe técnica da empresa com EPIs e ferramentas',
      }
    : profile.offers.find((o) => o.id === selectedOfferId) ?? profile.offers[0];

  const split = calculateSplitFees(selectedOffer.dailyRate);

  const filteredReviews = profile.reviews.filter((r) =>
    reviewFilter === 'todos' ? true : r.roleEvaluated === reviewFilter
  );

  const executedFor = profile.partnerHistory.filter((h) => h.relation === 'executou_para');
  const hiredPartners = profile.partnerHistory.filter((h) => h.relation === 'contratou');

  return (
    <div className="flex min-h-full flex-col bg-[#F4F6F8]">
      {/* Sticky Top Bar */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white px-4 safe-top pb-3 lg:px-8 lg:py-3">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-slate-900"
          >
            <ArrowLeft className="h-4.5 w-4.5" />
            Voltar
          </button>
          <span className="font-display text-sm font-bold text-slate-900 lg:text-base">
            Perfil Profissional
          </span>
          {!isOwnProfile ? (
            <button
              type="button"
              onClick={() => onToggleFavorite(profile.id)}
              aria-label="Favoritar parceiro"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            >
              <Heart
                className={`h-5 w-5 ${
                  profile.isFavorite ? 'fill-rose-500 text-rose-500' : 'text-slate-400'
                }`}
              />
            </button>
          ) : (
            <span className="w-8" />
          )}
        </div>
      </header>

      <div className="mx-auto w-full max-w-6xl flex-1 p-4 pb-28 lg:grid lg:grid-cols-12 lg:items-start lg:gap-6 lg:px-8 lg:py-6 lg:pb-10">
        <div className="space-y-3.5 lg:col-span-8">
        {/* Identity Card */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-start gap-3.5">
            <div
              className="flex h-15 w-15 shrink-0 items-center justify-center rounded-2xl font-display text-lg font-extrabold text-white"
              style={{ backgroundColor: profile.avatarBg }}
            >
              {profile.avatarInitials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <h1 className="truncate font-display text-lg font-extrabold text-slate-900">
                  {profile.name}
                </h1>
                {profile.verified && (
                  <BadgeCheck className="h-4.5 w-4.5 shrink-0 text-emerald-600" />
                )}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <RolePill kind={profile.kind} />
                <span className="text-[11px] font-medium text-slate-500">
                  {profile.documentLabel}
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  {profile.neighborhood}, {profile.city}
                </span>
                <span
                  className={`whitespace-nowrap ${
                    profile.availableToday
                      ? 'font-semibold text-emerald-700'
                      : 'text-slate-500'
                  }`}
                >
                  • {profile.availableSlotsLabel}
                </span>
              </div>
            </div>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-slate-600">{profile.bio}</p>

          {/* Specialties & Segments */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {profile.specialties.map((spec) => (
              <span
                key={spec}
                className="rounded-md bg-[#0F2942]/[0.07] px-2 py-0.5 text-[11px] font-semibold text-[#0F2942]"
              >
                {spec}
              </span>
            ))}
            {profile.segments?.map((seg) => (
              <span
                key={seg}
                className="rounded-md bg-blue-50 border border-blue-200/70 px-2 py-0.5 text-[11px] font-semibold text-blue-700"
              >
                {seg}
              </span>
            ))}
          </div>

          {/* Certificates & Gear Badges */}
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {profile.badges.map((badge) => (
              <span
                key={badge}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700"
              >
                <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                {badge}
              </span>
            ))}
          </div>
        </section>

        {/* Dual Reputation Block (Core Differentiator) */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Reputação Dupla na Plataforma
            </h2>
            <span className="text-[10px] font-semibold text-emerald-700">
              Avaliações verificadas
            </span>
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <div className="flex items-center gap-1 text-[11px] font-bold text-[#0F2942]">
                <Wrench className="h-3.5 w-3.5 text-[#EA580C]" />
                Como Executor
              </div>
              <div className="mt-1.5 flex items-baseline gap-1 tabular-nums">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                <span className="font-display text-xl font-extrabold text-slate-900">
                  {profile.executorScore.rating.toFixed(1)}
                </span>
                <span className="text-[11px] text-slate-500">
                  ({profile.executorScore.completedJobs} serviços)
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-600 tabular-nums">
                {profile.executorScore.punctualityPct}% pontualidade
              </p>
            </div>

            <div className="rounded-xl border border-blue-200/80 bg-blue-50/40 p-3">
              <div className="flex items-center gap-1 text-[11px] font-bold text-blue-900">
                <Briefcase className="h-3.5 w-3.5 text-blue-700" />
                Como Contratante
              </div>
              <div className="mt-1.5 flex items-baseline gap-1 tabular-nums">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                <span className="font-display text-xl font-extrabold text-slate-900">
                  {profile.contractorScore.rating.toFixed(1)}
                </span>
                <span className="text-[11px] text-slate-500">
                  ({profile.contractorScore.hiredJobs} obras)
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-600 tabular-nums">
                {profile.contractorScore.onTimePaymentPct}% pagto em dia
              </p>
            </div>
          </div>
        </section>

        {/* Offers / Flexible Company Team Selector */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4">
          {isCompanyWithFlexibleTeam ? (
            <div>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Montar Equipe da Empresa
                  </h2>
                  <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                    Até <strong className="text-slate-800">{maxTechs} técnicos</strong> disponíveis ·{' '}
                    <strong className="text-[#0F2942]">{formatBRL(perTechRate)}</strong> por técnico
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2 py-1 text-[10px] font-bold text-blue-700">
                  <Users className="h-3 w-3" />
                  Flexível
                </span>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {Array.from({ length: maxTechs }, (_, idx) => idx + 1).map((qty) => {
                  const active = selectedTechCount === qty;
                  const shortTag =
                    qty === 1 ? '1 téc.' : qty === 2 ? 'Dupla (2)' : qty === 3 ? 'Trio (3)' : `${qty} téc.`;
                  return (
                    <button
                      key={qty}
                      type="button"
                      onClick={() => setSelectedTechCount(qty)}
                      className={`rounded-xl border px-3 py-2 text-xs font-bold tabular-nums transition ${
                        active
                          ? 'border-[#0F2942] bg-[#0F2942] text-white shadow-xs'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      {shortTag}
                    </button>
                  );
                })}
                {maxTechs > 1 && (
                  <button
                    type="button"
                    onClick={() => setSelectedTechCount(maxTechs)}
                    className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                      selectedTechCount === maxTechs
                        ? 'border-blue-700 bg-blue-700 text-white shadow-xs'
                        : 'border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100'
                    }`}
                  >
                    Equipe inteira ({maxTechs})
                  </button>
                )}
              </div>

              <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-900">{selectedOffer.label}</span>
                  <span className="font-display text-sm font-extrabold text-[#0F2942] tabular-nums">
                    {formatBRL(selectedOffer.dailyRate)}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-600 tabular-nums">
                  {selectedTechCount} × {formatBRL(perTechRate)} / dia (negociável) ·{' '}
                  {selectedOffer.includes}
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Opções de Diária (Negociáveis)
                </h2>
                <span className="text-[11px] text-slate-500">Toque para selecionar</span>
              </div>

              <div className="mt-2.5 space-y-2">
                {profile.offers.map((offer) => {
                  const selected = offer.id === selectedOffer.id;
                  return (
                    <button
                      key={offer.id}
                      type="button"
                      onClick={() => setSelectedOfferId(offer.id)}
                      className={`flex w-full items-start justify-between gap-3 rounded-xl border p-3 text-left transition ${
                        selected
                          ? 'border-[#0F2942] bg-[#0F2942]/[0.03] ring-1 ring-[#0F2942]'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          {offer.teamSize > 1 && (
                            <Users className="h-3.5 w-3.5 shrink-0 text-blue-700" />
                          )}
                          <span className="text-xs font-bold text-slate-900">{offer.label}</span>
                        </div>
                        <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                          {offer.includes}
                        </p>
                      </div>
                      <div className="shrink-0 text-right tabular-nums">
                        <p className="font-display text-sm font-extrabold text-[#0F2942]">
                          {formatBRL(offer.dailyRate)}
                        </p>
                        <p className="text-[10px] text-slate-400">base / dia</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </section>

        {/* Tabs: Portfolio / Histórico / Avaliações */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="grid grid-cols-3 border-b border-slate-200 bg-slate-50">
            {[
              { id: 'portfolio' as const, label: `Portfólio (${profile.portfolio.length})` },
              { id: 'historico' as const, label: `Parceiros (${profile.partnerHistory.length})` },
              { id: 'avaliacoes' as const, label: `Notas (${profile.reviews.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`border-b-2 py-3 text-xs font-bold transition ${
                  activeTab === tab.id
                    ? 'border-[#EA580C] bg-white text-[#0F2942]'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="p-4">
            {activeTab === 'portfolio' && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {profile.portfolio.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLightboxItem(item)}
                    className="group overflow-hidden rounded-xl border border-slate-200 bg-white text-left transition hover:border-slate-300"
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                      {item.verifiedOnPlatform && (
                        <span className="absolute top-1.5 left-1.5 inline-flex items-center gap-0.5 rounded-md bg-emerald-600/95 px-1.5 py-0.5 text-[9px] font-bold text-white shadow-xs">
                          <ShieldCheck className="h-2.5 w-2.5" />
                          Verificado
                        </span>
                      )}
                    </div>
                    <div className="p-2.5">
                      <p className="line-clamp-2 text-xs font-bold leading-snug text-slate-900">
                        {item.title}
                      </p>
                      <p className="mt-1 text-[10px] text-slate-500">
                        {item.location} · {item.dateLabel}
                      </p>
                      {item.clientName && (
                        <p className="mt-0.5 truncate text-[10px] font-medium text-[#0F2942]">
                          Para: {item.clientName}
                        </p>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}

            {activeTab === 'historico' && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Para quem já executou serviços
                  </h3>
                  {executedFor.length === 0 ? (
                    <p className="mt-1.5 text-xs text-slate-500">Nenhum registro ainda.</p>
                  ) : (
                    <div className="mt-2 space-y-2">
                      {executedFor.map((h) => (
                        <button
                          key={`${h.partnerId}-exec`}
                          type="button"
                          onClick={() => onSelectPartnerProfile(h.partnerId)}
                          className="flex w-full items-center justify-between rounded-xl border border-slate-200 p-3 text-left hover:bg-slate-50"
                        >
                          <div>
                            <p className="text-xs font-bold text-slate-900">{h.partnerName}</p>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              {h.jobsCount}{' '}
                              {h.jobsCount === 1 ? 'serviço concluído' : 'serviços concluídos'} ·{' '}
                              {h.partnerKind === 'empresa' ? 'Empresa' : 'Autônomo'}
                            </p>
                          </div>
                          <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-1 text-xs font-bold text-amber-800 tabular-nums">
                            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                            {h.avgRating.toFixed(1)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
                    Quem já contratou (como parceiro contratante)
                  </h3>
                  {hiredPartners.length === 0 ? (
                    <p className="mt-1.5 text-xs text-slate-500">
                      Ainda não contratou reforço pela plataforma.
                    </p>
                  ) : (
                    <div className="mt-2 space-y-2">
                      {hiredPartners.map((h) => (
                        <button
                          key={`${h.partnerId}-hire`}
                          type="button"
                          onClick={() => onSelectPartnerProfile(h.partnerId)}
                          className="flex w-full items-center justify-between rounded-xl border border-blue-100 bg-blue-50/30 p-3 text-left hover:bg-blue-50/60"
                        >
                          <div>
                            <p className="text-xs font-bold text-slate-900">{h.partnerName}</p>
                            <p className="mt-0.5 text-[11px] text-slate-600">
                              {h.jobsCount}{' '}
                              {h.jobsCount === 1 ? 'contratação paga' : 'contratações pagas'} ·{' '}
                              {h.partnerKind === 'empresa' ? 'Empresa' : 'Autônomo'}
                            </p>
                          </div>
                          <span className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-xs font-bold text-slate-800 border border-slate-200 tabular-nums">
                            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                            {h.avgRating.toFixed(1)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'avaliacoes' && (
              <div className="space-y-3">
                <div className="flex gap-1.5">
                  {[
                    { id: 'todos' as const, label: 'Todas' },
                    { id: 'executor' as const, label: 'Como Executor' },
                    { id: 'contratante' as const, label: 'Como Contratante' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setReviewFilter(f.id)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                        reviewFilter === f.id
                          ? 'bg-[#0F2942] text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {filteredReviews.length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-500">
                    Nenhuma avaliação nessa categoria ainda.
                  </p>
                ) : (
                  filteredReviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-slate-900">{rev.authorName}</p>
                          <p className="text-[10px] text-slate-500">
                            {rev.roleEvaluated === 'executor'
                              ? 'Avaliou como Executor'
                              : 'Avaliou como Contratante'}{' '}
                            · {rev.dateLabel}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-0.5 text-xs font-bold text-slate-900 tabular-nums">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                          {rev.rating.toFixed(1)}
                        </span>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-slate-700">
                        "{rev.comment}"
                      </p>
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {rev.criteria.map((c) => (
                          <span
                            key={c.label}
                            className="rounded-md bg-white px-2 py-0.5 text-[10px] font-medium text-slate-600 border border-slate-200 tabular-nums"
                          >
                            {c.label}: <strong>{c.score}</strong>
                          </span>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </section>
        </div>

        {/* Desktop Right Sticky Action Sidebar */}
        {!isOwnProfile && (
          <aside className="hidden lg:block lg:col-span-4 lg:sticky lg:top-20">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Resumo da Contratação
                </p>
                <p className="mt-1 text-sm font-bold text-slate-900">{selectedOffer.label}</p>
                <p className="mt-1 font-display text-2xl font-extrabold text-[#0F2942] tabular-nums">
                  {formatBRL(selectedOffer.dailyRate)}
                  <span className="ml-1 text-xs font-normal text-slate-500">/ dia</span>
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs tabular-nums space-y-1">
                <div className="flex justify-between text-slate-600">
                  <span>Diária negociável</span>
                  <span className="font-semibold text-slate-900">
                    {formatBRL(split.dailyRate)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Taxa de serviço (5%)</span>
                  <span>+ {formatBRL(split.contractorFee)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-1.5 font-extrabold text-[#0F2942]">
                  <span>Total em custódia</span>
                  <span>{formatBRL(split.contractorTotal)}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onOpenProposal(profile, selectedOffer)}
                className="w-full rounded-xl bg-[#EA580C] px-4 py-3.5 text-sm font-bold text-white shadow-xs hover:bg-[#C2410C] active:scale-[0.99] transition"
              >
                {isCompanyWithFlexibleTeam
                  ? selectedTechCount === maxTechs && maxTechs > 1
                    ? `Propor Equipe (${maxTechs})`
                    : `Propor p/ ${selectedTechCount} ${
                        selectedTechCount === 1 ? 'Técnico' : 'Técnicos'
                      }`
                  : 'Propor Diária / Negociar'}
              </button>
            </div>
          </aside>
        )}
      </div>

      {/* Mobile Sticky Bottom Proposal Bar */}
      {!isOwnProfile && (
        <div className="sticky bottom-0 z-20 border-t border-slate-200 bg-white px-4 py-3 shadow-md safe-bottom lg:hidden">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-semibold uppercase text-slate-500">
                {isCompanyWithFlexibleTeam
                  ? selectedOffer.label
                  : selectedOffer.teamSize > 1
                  ? 'Diária da equipe'
                  : 'Diária negociável'}
              </p>
              <p className="font-display text-lg font-extrabold text-[#0F2942] tabular-nums leading-tight">
                {formatBRL(selectedOffer.dailyRate)}
              </p>
              <p className="text-[10px] text-slate-500 tabular-nums">
                +5% taxa = {formatBRL(split.contractorTotal)} em custódia
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenProposal(profile, selectedOffer)}
              className="flex-1 rounded-xl bg-[#EA580C] px-4 py-3.5 text-sm font-bold text-white shadow-xs hover:bg-[#C2410C] active:scale-[0.99] transition"
            >
              {isCompanyWithFlexibleTeam
                ? selectedTechCount === maxTechs && maxTechs > 1
                  ? `Propor Equipe (${maxTechs})`
                  : `Propor p/ ${selectedTechCount} ${selectedTechCount === 1 ? 'Técnico' : 'Técnicos'}`
                : 'Propor Diária / Negociar'}
            </button>
          </div>
        </div>
      )}

      {/* Lightbox Modal for Portfolio Photos */}
      {lightboxItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4"
          onClick={() => setLightboxItem(null)}
        >
          <div
            className="w-full max-w-sm overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative">
              <img
                src={lightboxItem.imageUrl}
                alt={lightboxItem.title}
                className="aspect-[4/3] w-full object-cover"
              />
              <button
                type="button"
                onClick={() => setLightboxItem(null)}
                className="absolute top-3 right-3 rounded-full bg-black/60 p-1.5 text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4">
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                  {lightboxItem.category}
                </span>
                {lightboxItem.verifiedOnPlatform && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Serviço executado na plataforma
                  </span>
                )}
              </div>
              <h3 className="mt-2 font-display text-base font-bold text-slate-900">
                {lightboxItem.title}
              </h3>
              <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                <Building2 className="h-3.5 w-3.5" />
                Contratante: {lightboxItem.clientName ?? 'Obra própria'} · {lightboxItem.location}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
