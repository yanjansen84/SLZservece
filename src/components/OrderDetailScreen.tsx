import { useState } from 'react';
import {
  AlertOctagon,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Clock,
  EyeOff,
  MapPin,
  Navigation,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import { ProfessionalProfile, ServiceOrder } from '../types';
import { calculateSplitFees, formatBRL } from '../utils/finance';

interface OrderDetailScreenProps {
  order: ServiceOrder;
  contractor: ProfessionalProfile;
  executor: ProfessionalProfile;
  currentUserId: string;
  onBack: () => void;
  onCheckIn: (orderId: string) => void;
  onUploadPhotoFile: (orderId: string, file: File, addToPortfolio: boolean) => Promise<void>;
  onRequestRelease: (orderId: string) => void;
  onConfirmAndRelease: (orderId: string) => void;
  onOpenDispute: (orderId: string, reason: string) => void;
  onSubmitReview: (
    orderId: string,
    rating: number,
    comment: string,
    criteria: { label: string; score: number }[]
  ) => void;
}

export function OrderDetailScreen({
  order,
  contractor,
  executor,
  currentUserId,
  onBack,
  onCheckIn,
  onUploadPhotoFile,
  onRequestRelease,
  onConfirmAndRelease,
  onOpenDispute,
  onSubmitReview,
}: OrderDetailScreenProps) {
  const iAmContractor = order.contractorId === currentUserId;
  const counterpart = iAmContractor ? executor : contractor;
  const split = calculateSplitFees(order.dailyRate);

  const [publishToPortfolio, setPublishToPortfolio] = useState(true);
  const [showPhotoPicker, setShowPhotoPicker] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [showDisputeModal, setShowDisputeModal] = useState(false);
  const [disputeReason, setDisputeReason] = useState('');

  const [showReviewModal, setShowReviewModal] = useState(false);
  const [rating, setRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  const alreadyReviewed = iAmContractor ? order.contractorReviewed : order.executorReviewed;
  const bothReviewed = order.contractorReviewed && order.executorReviewed;

  const steps = [
    { key: 'confirmado', label: 'Pago em custódia', done: true },
    {
      key: 'checkin',
      label: order.checkinTime ? `Check-in (${order.checkinTime})` : 'Check-in no local',
      done: ['checkin_feito', 'fotos_enviadas', 'concluido'].includes(order.status),
    },
    {
      key: 'fotos',
      label: 'Fotos de evidência',
      done: order.evidencePhotos.length > 0 && ['fotos_enviadas', 'concluido'].includes(order.status),
    },
    {
      key: 'concluido',
      label: 'Pagamento liberado',
      done: order.status === 'concluido',
    },
  ];

  const handleSaveReview = () => {
    const criteriaLabels = iAmContractor
      ? ['Acabamento', 'Pontualidade', 'Domínio técnico', 'Postura']
      : ['Clareza do escopo', 'Apoio/material', 'Respeito ao horário', 'Conduta'];
    onSubmitReview(
      order.id,
      rating,
      reviewComment.trim() ||
        (iAmContractor
          ? 'Serviço bem executado dentro do combinado.'
          : 'Excelente contratante, escopo claro e pagamento rápido.'),
      criteriaLabels.map((label) => ({ label, score: rating }))
    );
    setShowReviewModal(false);
    setReviewComment('');
  };

  return (
    <div className="flex min-h-full flex-col bg-[#F4F6F8]">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white px-4 safe-top pb-3 lg:px-8 lg:py-3">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700"
          >
            <ArrowLeft className="h-4.5 w-4.5" />
            Voltar
          </button>
          <span className="font-display text-sm font-bold text-slate-900 lg:text-base">
            {order.osCode} · Em Campo
          </span>
          <span className="w-12" />
        </div>
      </header>

      <div className="mx-auto w-full max-w-5xl flex-1 space-y-3.5 p-4 pb-28 lg:px-8 lg:py-6">
        {/* Role & Status Banner */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <span
              className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                iAmContractor ? 'bg-blue-50 text-blue-700' : 'bg-emerald-50 text-emerald-700'
              }`}
            >
              {iAmContractor ? 'Você contratou este serviço' : 'Você está executando'}
            </span>
            <span className="text-xs font-bold text-slate-600">{order.dateLabel}</span>
          </div>

          <h1 className="mt-2 font-display text-base font-extrabold text-slate-900">
            {order.specialty} — {order.offerLabel}
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            {iAmContractor ? 'Executor: ' : 'Contratante: '}
            <strong>{counterpart.name}</strong>
          </p>

          {/* Timeline */}
          <div className="mt-4 grid grid-cols-4 gap-1.5">
            {steps.map((s) => (
              <div key={s.key} className="text-center">
                <div
                  className={`mx-auto flex h-6 w-6 items-center justify-center rounded-full ${
                    s.done ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-400'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                </div>
                <p
                  className={`mt-1 text-[10px] leading-tight ${
                    s.done ? 'font-bold text-slate-800' : 'text-slate-400'
                  }`}
                >
                  {s.label}
                </p>
              </div>
            ))}
          </div>

          {order.status === 'em_mediacao' && (
            <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              <strong>Mediação aberta:</strong> O repasse está congelado temporariamente enquanto o
              suporte analisa o chat, check-in e fotos enviadas.
            </div>
          )}
        </section>

        {/* Address Unlocked & Scope */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#EA580C]" />
              <div>
                <p className="text-[10px] font-bold uppercase text-emerald-700">
                  Endereço liberado após custódia
                </p>
                <p className="text-xs font-semibold text-slate-900">{order.fullAddress}</p>
                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                  <Clock className="h-3 w-3" />
                  Horário: {order.timeWindow}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => alert(`Abrindo rota no Maps para: ${order.fullAddress}`)}
              className="shrink-0 rounded-lg bg-slate-100 p-2 text-[#0F2942] hover:bg-slate-200"
              title="Abrir no Maps"
            >
              <Navigation className="h-4 w-4" />
            </button>
          </div>

          <div className="border-t border-slate-100 pt-2.5 text-xs text-slate-600">
            <p className="font-bold text-slate-800">Escopo da OS</p>
            <p className="mt-0.5 leading-relaxed">{order.scope}</p>
          </div>
        </section>

        {/* Evidence Photos (Before/After -> Portfolio) */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Fotos de Evidência do Serviço
              </h2>
              <p className="text-[11px] text-slate-500">
                Comprovam a entrega e alimentam o portfólio verificado.
              </p>
            </div>
            {!iAmContractor && order.status !== 'concluido' && (
              <button
                type="button"
                onClick={() => setShowPhotoPicker(true)}
                className="inline-flex items-center gap-1 rounded-xl bg-[#0F2942] px-3 py-2 text-xs font-bold text-white"
              >
                <Camera className="h-3.5 w-3.5" />
                Anexar
              </button>
            )}
          </div>

          {order.evidencePhotos.length === 0 ? (
            <div className="mt-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center text-xs text-slate-500">
              Nenhuma foto anexada ainda.
            </div>
          ) : (
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              {order.evidencePhotos.map((url, idx) => (
                <div
                  key={`${url}-${idx}`}
                  className="overflow-hidden rounded-xl border border-slate-200"
                >
                  <img
                    src={url}
                    alt={`Evidência ${idx + 1}`}
                    className="aspect-[4/3] w-full object-cover"
                  />
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Financial Escrow Card */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 text-xs tabular-nums">
          <div className="flex items-center gap-1.5 text-emerald-700 font-bold">
            <ShieldCheck className="h-4 w-4" />
            Resumo Financeiro (Taxa 5% / 5%)
          </div>
          <div className="mt-2.5 space-y-1">
            <div className="flex justify-between text-slate-600">
              <span>Valor da diária acordada</span>
              <span className="font-semibold text-slate-900">{formatBRL(split.dailyRate)}</span>
            </div>
            {iAmContractor ? (
              <>
                <div className="flex justify-between text-slate-500">
                  <span>Taxa contratante (5%)</span>
                  <span>+ {formatBRL(split.contractorFee)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-100 pt-1.5 text-sm font-extrabold text-[#0F2942]">
                  <span>Total em custódia ({order.paidWith.toUpperCase()})</span>
                  <span>{formatBRL(split.contractorTotal)}</span>
                </div>
              </>
            ) : (
              <>
                <div className="flex justify-between text-slate-500">
                  <span>Taxa executor (5%)</span>
                  <span className="text-rose-600">- {formatBRL(split.executorFee)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-100 pt-1.5 text-sm font-extrabold text-emerald-700">
                  <span>
                    {order.status === 'concluido'
                      ? 'Creditado na sua carteira'
                      : 'Líquido a receber na liberação'}
                  </span>
                  <span>{formatBRL(split.executorNet)}</span>
                </div>
              </>
            )}
          </div>
        </section>

        {/* Blind Review Card after Completion */}
        {order.status === 'concluido' && (
          <section className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
            <div className="flex items-start gap-2.5">
              <EyeOff className="mt-0.5 h-4.5 w-4.5 shrink-0 text-amber-700" />
              <div className="flex-1">
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Avaliação Mútua Cega
                </h3>
                <p className="mt-0.5 text-xs text-slate-700">
                  {bothReviewed
                    ? 'Ambos avaliaram! As notas já estão publicadas nos perfis.'
                    : alreadyReviewed
                    ? 'Sua avaliação foi registrada com sigilo e será publicada assim que a outra parte avaliar (ou em 7 dias).'
                    : `Avalie ${counterpart.shortName} como ${
                        iAmContractor ? 'Executor' : 'Contratante'
                      }. Sua nota só aparece quando ambos avaliarem.`}
                </p>
                {!alreadyReviewed && (
                  <button
                    type="button"
                    onClick={() => setShowReviewModal(true)}
                    className="mt-3 rounded-xl bg-[#0F2942] px-4 py-2.5 text-xs font-bold text-white"
                  >
                    Avaliar {counterpart.shortName} agora
                  </button>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Support / Dispute Trigger */}
        {order.status !== 'concluido' && order.status !== 'em_mediacao' && (
          <button
            type="button"
            onClick={() => setShowDisputeModal(true)}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-white py-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
          >
            <AlertOctagon className="h-3.5 w-3.5" />
            Reportar imprevisto / Abrir mediação
          </button>
        )}
      </div>

      {/* Contextual Bottom CTA */}
      {order.status !== 'concluido' && order.status !== 'em_mediacao' && (
        <div className="sticky bottom-0 z-20 border-t border-slate-200 bg-white p-4 safe-bottom">
          <div className="mx-auto w-full max-w-5xl lg:px-4">
          {!iAmContractor ? (
            order.status === 'confirmado' || order.status === 'a_caminho' ? (
              <button
                type="button"
                onClick={() => onCheckIn(order.id)}
                className="w-full rounded-xl bg-[#EA580C] py-3.5 text-sm font-bold text-white shadow-xs hover:bg-[#C2410C]"
              >
                Fazer Check-in no Local Agora
              </button>
            ) : order.status === 'checkin_feito' ? (
              <button
                type="button"
                onClick={() => onRequestRelease(order.id)}
                className="w-full rounded-xl bg-emerald-600 py-3.5 text-sm font-bold text-white shadow-xs hover:bg-emerald-700"
              >
                Finalizar Serviço & Solicitar Liberação
              </button>
            ) : (
              <div className="rounded-xl bg-purple-50 border border-purple-200 py-3 text-center text-xs font-bold text-purple-800">
                Aguardando {contractor.shortName} confirmar conclusão (liberação automática em 24h)
              </div>
            )
          ) : (
            <button
              type="button"
              onClick={() => onConfirmAndRelease(order.id)}
              className="w-full rounded-xl bg-emerald-600 py-3.5 text-sm font-bold text-white shadow-xs hover:bg-emerald-700"
            >
              Confirmar Conclusão & Liberar {formatBRL(split.executorNet)}
            </button>
          )}
          </div>
        </div>
      )}

      {/* Real Field Photo Upload Modal */}
      {showPhotoPicker && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 sm:items-center sm:p-4">
          <div className="w-full max-w-[430px] rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900">
                Enviar Foto do Serviço
              </h3>
              <button
                type="button"
                aria-label="Fechar"
                onClick={() => setShowPhotoPicker(false)}
                className="rounded-lg p-1 text-slate-400"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <label className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 p-2.5 text-xs font-medium text-emerald-900">
              <input
                type="checkbox"
                checked={publishToPortfolio}
                onChange={(e) => setPublishToPortfolio(e.target.checked)}
                className="h-4 w-4 accent-emerald-600"
              />
              Publicar automaticamente no meu Portfólio Verificado
            </label>

            {photoError && (
              <p className="mt-2 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {photoError}
              </p>
            )}

            <label className="mt-3 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center hover:bg-slate-100">
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                disabled={uploadingPhoto}
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setPhotoError('');
                  try {
                    setUploadingPhoto(true);
                    await onUploadPhotoFile(order.id, file, publishToPortfolio);
                    setShowPhotoPicker(false);
                  } catch (err) {
                    setPhotoError(
                      err instanceof Error ? err.message : 'Não foi possível enviar a foto.'
                    );
                  } finally {
                    setUploadingPhoto(false);
                  }
                }}
              />
              <Camera className="h-8 w-8 text-[#0F2942]" />
              <p className="mt-2 text-xs font-bold text-slate-900">
                {uploadingPhoto ? 'Enviando foto...' : 'Tirar foto ou escolher da galeria'}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">JPG, PNG ou WebP · Máx. 5 MB</p>
            </label>
          </div>
        </div>
      )}

      {/* Blind Review Modal (Screen 11) */}
      {showReviewModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 sm:items-center sm:p-4">
          <div className="w-full max-w-[430px] rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900">
                Avaliar {counterpart.shortName}
              </h3>
              <button
                type="button"
                onClick={() => setShowReviewModal(false)}
                className="rounded-lg p-1 text-slate-400"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Papel avaliado:{' '}
              <strong>{iAmContractor ? 'Como Executor' : 'Como Contratante'}</strong>
            </p>

            <div className="mt-4 flex justify-center gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  className="p-1 transition hover:scale-110"
                >
                  <Star
                    className={`h-8 w-8 ${
                      n <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                    }`}
                  />
                </button>
              ))}
            </div>

            <textarea
              rows={3}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder={
                iAmContractor
                  ? 'Como foi o acabamento, pontualidade e postura na obra?'
                  : 'O escopo estava claro? Houve apoio de material e respeito ao horário?'
              }
              className="mt-4 w-full rounded-xl border border-slate-300 p-3 text-xs text-slate-900"
            />

            <button
              type="button"
              onClick={handleSaveReview}
              className="mt-4 w-full rounded-xl bg-[#EA580C] py-3.5 text-sm font-bold text-white"
            >
              Enviar Avaliação Cega
            </button>
          </div>
        </div>
      )}

      {/* Dispute Modal (Screen 15) */}
      {showDisputeModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 sm:items-center sm:p-4">
          <div className="w-full max-w-[430px] rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-rose-700">
                Abrir Mediação · {order.osCode}
              </h3>
              <button
                type="button"
                onClick={() => setShowDisputeModal(false)}
                className="rounded-lg p-1 text-slate-400"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Ao abrir mediação, o repasse em custódia é congelado e nossa equipe analisa chat,
              horário de check-in e fotos da OS.
            </p>
            <textarea
              rows={3}
              value={disputeReason}
              onChange={(e) => setDisputeReason(e.target.value)}
              placeholder="Descreva o ocorrido (ex: no-show, divergência de escopo, atraso grave)..."
              className="mt-3 w-full rounded-xl border border-slate-300 p-3 text-xs text-slate-900"
            />
            <button
              type="button"
              onClick={() => {
                onOpenDispute(order.id, disputeReason || 'Divergência reportada na execução.');
                setShowDisputeModal(false);
              }}
              className="mt-3 w-full rounded-xl bg-rose-600 py-3 text-sm font-bold text-white"
            >
              Congelar Custódia e Abrir Chamado
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
