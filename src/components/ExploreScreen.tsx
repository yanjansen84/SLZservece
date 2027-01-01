import { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ChevronRight,
  MapPin,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Users,
} from 'lucide-react';
import { ALL_SPECIALTIES } from '../data/catalog';
import { AccountKind, ProfessionalProfile, Specialty } from '../types';
import { formatBRL } from '../utils/finance';
import { RolePill } from './BottomNav';

interface ExploreScreenProps {
  profiles: ProfessionalProfile[];
  currentUserId: string;
  onSelectProfile: (profileId: string) => void;
}

const DATE_OPTIONS = ['Hoje', 'Amanhã', 'Sáb 16/05', 'Todas'];

export function ExploreScreen({
  profiles,
  currentUserId,
  onSelectProfile,
}: ExploreScreenProps) {
  const [selectedDate, setSelectedDate] = useState<string>('Hoje');
  const [entityFilter, setEntityFilter] = useState<'todos' | AccountKind>('todos');
  const [selectedSpecialty, setSelectedSpecialty] = useState<Specialty | 'Todas'>('Todas');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyNr35, setOnlyNr35] = useState(false);
  const [onlyVehicle, setOnlyVehicle] = useState(false);

  const filtered = useMemo(() => {
    return profiles
      .filter((p) => p.id !== currentUserId)
      .filter((p) => {
        if (selectedDate === 'Hoje') return p.availableToday;
        if (selectedDate !== 'Todas') return p.availableDates.includes(selectedDate);
        return true;
      })
      .filter((p) => (entityFilter === 'todos' ? true : p.kind === entityFilter))
      .filter((p) =>
        selectedSpecialty === 'Todas' ? true : p.specialties.includes(selectedSpecialty)
      )
      .filter((p) => (onlyNr35 ? p.badges.some((b) => b.includes('NR-35')) : true))
      .filter((p) =>
        onlyVehicle
          ? p.badges.some((b) => b.includes('Veículo') || b.includes('Fiorino') || b.includes('Moto'))
          : true
      )
      .filter((p) => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          p.neighborhood.toLowerCase().includes(q) ||
          p.specialties.some((s) => s.toLowerCase().includes(q))
        );
      });
  }, [profiles, currentUserId, selectedDate, entityFilter, selectedSpecialty, onlyNr35, onlyVehicle, searchQuery]);

  const techsCount = filtered.filter((p) => p.kind === 'autonomo').length;
  const teamsCount = filtered.filter((p) => p.kind === 'empresa').length;

  return (
    <div className="flex flex-col pb-6">
      {/* Top Header */}
      <header className="relative z-20 bg-[#0F2942] px-4 safe-top pb-3 text-white shadow-xs lg:sticky lg:top-0 lg:border-b lg:border-slate-200 lg:bg-white lg:px-8 lg:py-4 lg:text-slate-900">
        <div className="mx-auto w-full max-w-6xl">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 lg:hidden">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 border border-white/15">
                <ShieldCheck className="h-4.5 w-4.5 text-[#EA580C]" />
              </div>
              <div>
                <h1 className="font-display text-base font-extrabold leading-none tracking-tight">
                  SLZ Service
                </h1>
                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-300">
                  <MapPin className="h-3 w-3 text-orange-400" />
                  São Luís - MA
                </p>
              </div>
            </div>

            <div className="hidden lg:block">
              <h1 className="font-display text-xl font-extrabold text-[#0F2942]">
                Explorar Técnicos & Equipes Disponíveis
              </h1>
              <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                <MapPin className="h-3.5 w-3.5 text-[#EA580C]" />
                São Luís - MA · Negocie diárias com custódia protegida
              </p>
            </div>

            {/* Desktop Inline Search */}
            <div className="relative hidden w-full max-w-sm lg:block">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar técnico, equipe, CFTV, bairro..."
                className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F2942] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-medium text-slate-200 lg:hidden">
              Taxa fixa <span className="font-bold text-white tabular-nums">5% / 5%</span>
            </div>
          </div>

          {/* Mobile Search Input */}
          <div className="relative mt-3 lg:hidden">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar técnico, equipe, CFTV, bairro..."
              className="w-full rounded-xl bg-white py-2.5 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-400"
            />
          </div>
        </div>
      </header>

      {/* Filters Block */}
      <section className="border-b border-slate-200 bg-white px-4 py-3 lg:px-8">
        <div className="mx-auto w-full max-w-6xl space-y-2.5">
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
            {/* Date Selector */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <span className="mr-0.5 flex shrink-0 items-center gap-1 text-xs font-semibold text-slate-500">
                <Calendar className="h-3.5 w-3.5" />
              </span>
              {DATE_OPTIONS.map((d) => {
                const active = selectedDate === d;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setSelectedDate(d)}
                    className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'bg-[#0F2942] text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {d}
                  </button>
                );
              })}
            </div>

            {/* Entity Type Segmented Control */}
            <div className="grid grid-cols-3 rounded-xl bg-slate-100 p-1 lg:w-80">
              {[
                { id: 'todos' as const, label: 'Todos' },
                { id: 'autonomo' as const, label: 'Técnicos' },
                { id: 'empresa' as const, label: 'Equipes / Empr.' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setEntityFilter(opt.id)}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                    entityFilter === opt.id
                      ? 'bg-white text-[#0F2942] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
            {/* Specialty Chips */}
            <div className="relative flex-1 min-w-0">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5 pr-7">
                <button
                  type="button"
                  onClick={() => setSelectedSpecialty('Todas')}
                  className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition ${
                    selectedSpecialty === 'Todas'
                      ? 'border-[#EA580C] bg-orange-50 text-[#C2410C] font-semibold'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  Todas especialidades
                </button>
                {ALL_SPECIALTIES.map((spec) => {
                  const active = selectedSpecialty === spec;
                  return (
                    <button
                      key={spec}
                      type="button"
                      onClick={() => setSelectedSpecialty(spec)}
                      className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition ${
                        active
                          ? 'border-[#EA580C] bg-orange-50 text-[#C2410C] font-semibold'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      {spec}
                    </button>
                  );
                })}
              </div>
              <div className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-white to-transparent" />
            </div>

            {/* Quick Technical Toggles */}
            <div className="flex shrink-0 items-center gap-2 pt-0.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                <SlidersHorizontal className="h-3 w-3" />
                Filtros:
              </span>
              <button
                type="button"
                onClick={() => setOnlyNr35((v) => !v)}
                className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition ${
                  onlyNr35
                    ? 'border-[#0F2942] bg-[#0F2942] text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-600'
                }`}
              >
                NR-35 (Altura)
              </button>
              <button
                type="button"
                onClick={() => setOnlyVehicle((v) => !v)}
                className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition ${
                  onlyVehicle
                    ? 'border-[#0F2942] bg-[#0F2942] text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-600'
                }`}
              >
                Com Veículo
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Results Summary + Responsive Grid */}
      <div className="mx-auto w-full max-w-6xl px-4 lg:px-8">
        <div className="flex items-center justify-between pt-4 pb-3">
          <p className="text-xs font-semibold text-slate-600 tabular-nums">
            {filtered.length} {filtered.length === 1 ? 'disponível' : 'disponíveis'}{' '}
            {selectedDate !== 'Todas' ? `(${selectedDate.toLowerCase()})` : ''}
            <span className="font-normal text-slate-400">
              {' '}
              · {techsCount} téc. · {teamsCount} equip.
            </span>
          </p>
        </div>

        {/* Cards Grid */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3 lg:gap-4">
          {filtered.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <p className="text-sm font-semibold text-slate-800">
              Nenhum profissional encontrado para esses filtros.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Tente mudar a data para "Todas" ou remover algum filtro técnico.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedDate('Todas');
                setEntityFilter('todos');
                setSelectedSpecialty('Todas');
                setOnlyNr35(false);
                setOnlyVehicle(false);
                setSearchQuery('');
              }}
              className="mt-3 rounded-lg bg-[#0F2942] px-4 py-2 text-xs font-bold text-white"
            >
              Limpar filtros
            </button>
          </div>
        ) : (
          filtered.map((profile) => {
            const primaryOffer = profile.offers[0];
            return (
              <article
                key={profile.id}
                onClick={() => onSelectProfile(profile.id)}
                className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs transition hover:border-slate-300 active:scale-[0.99]"
              >
                <div className="flex items-start gap-3">
                  {/* Avatar */}
                  <div
                    className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl font-display text-sm font-bold text-white"
                    style={{ backgroundColor: profile.avatarBg }}
                  >
                    {profile.avatarInitials}
                    {profile.availableToday && (
                      <span
                        title="Disponível hoje"
                        className="absolute -right-1 -bottom-1 h-3.5 w-3.5 rounded-full border-2 border-white bg-[#059669]"
                      />
                    )}
                  </div>

                  {/* Main Info */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="truncate font-display text-[15px] font-bold text-slate-900">
                        {profile.name}
                      </h2>
                      <div className="flex shrink-0 items-center gap-1 text-xs font-bold text-slate-900 tabular-nums">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {profile.executorScore.rating.toFixed(1)}
                        <span className="font-normal text-slate-500">
                          ({profile.executorScore.completedJobs})
                        </span>
                      </div>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <RolePill kind={profile.kind} />
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                          profile.availableToday
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            profile.availableToday ? 'bg-emerald-500' : 'bg-slate-400'
                          }`}
                        />
                        {profile.availableSlotsLabel}
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-[11px] text-slate-500">
                        <MapPin className="h-3 w-3 text-slate-400" />
                        {profile.neighborhood}
                        {profile.distanceKm > 0 ? ` (${profile.distanceKm} km)` : ''}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Specialties & Gear */}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {profile.specialties.slice(0, 3).map((spec) => (
                    <span
                      key={spec}
                      className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                    >
                      {spec}
                    </span>
                  ))}
                  {profile.badges.slice(0, 2).map((badge) => (
                    <span
                      key={badge}
                      className="inline-flex items-center gap-0.5 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600"
                    >
                      <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                      {badge}
                    </span>
                  ))}
                </div>

                {/* Portfolio Preview Strip (if photos exist) */}
                {profile.portfolio.length > 0 && (
                  <div className="mt-3 flex items-center gap-2">
                    {profile.portfolio.slice(0, 3).map((item) => (
                      <div
                        key={item.id}
                        className="relative h-12 w-16 overflow-hidden rounded-lg border border-slate-200 bg-slate-100"
                      >
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ))}
                    <span className="text-[11px] text-slate-500">
                      +{profile.portfolio.length}{' '}
                      {profile.portfolio.length === 1 ? 'foto verificada' : 'fotos verificadas'}
                    </span>
                  </div>
                )}

                {/* Footer Price & CTA */}
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">
                      {profile.kind === 'empresa' && profile.availableTechnicians ? (
                        <span className="inline-flex items-center gap-1 text-blue-700 font-semibold">
                          <Users className="h-3 w-3" />
                          Contrate de 1 até {profile.availableTechnicians} técnicos
                        </span>
                      ) : (
                        'Diária base negociável'
                      )}
                    </p>
                    <p className="font-display text-base font-extrabold text-[#0F2942] tabular-nums">
                      {formatBRL(
                        profile.kind === 'empresa' && profile.perTechnicianRate
                          ? profile.perTechnicianRate
                          : primaryOffer.dailyRate
                      )}
                      <span className="ml-1 text-[11px] font-normal text-slate-500">
                        {profile.kind === 'empresa' ? '/ técnico · dia' : '/ dia'}
                      </span>
                    </p>
                  </div>

                  <span className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white">
                    Ver perfil
                    <ChevronRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </article>
            );
          })
        )}
        </div>
      </div>
    </div>
  );
}
