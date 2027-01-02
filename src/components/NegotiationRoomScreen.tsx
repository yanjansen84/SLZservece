import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  DollarSign,
  Loader2,
  Lock,
  QrCode,
  Send,
  ShieldCheck,
  Star,
  Wallet,
  X,
} from 'lucide-react';
import { PixChargeResponse } from '../services/slzService';
import { NegotiationThread, ProfessionalProfile } from '../types';
import { calculateSplitFees, containsBlockedContact, formatBRL } from '../utils/finance';

interface NegotiationRoomScreenProps {
  thread: NegotiationThread;
  counterpart: ProfessionalProfile;
  currentUserId: string;
  walletBalance: number;
  onBack: () => void;
  onOpenProfile: (profileId: string) => void;
  onSendMessage: (threadId: string, text: string) => void;
  onSendCounterProposal: (threadId: string, newAmount: number, note: string) => void;
  onAcceptProposal: (threadId: string) => void;
  onRejectProposal: (threadId: string) => void;
  onCreatePixCharge: (threadId: string, cpfCnpj?: string) => Promise<PixChargeResponse>;
  onPayWithWallet: (threadId: string) => Promise<void>;
  onGoToOrder: (osCode: string) => void;
}

export function NegotiationRoomScreen({
  thread,
  counterpart,
  currentUserId,
  walletBalance,
  onBack,
  onOpenProfile,
  onSendMessage,
  onSendCounterProposal,
  onAcceptProposal,
  onRejectProposal,
  onCreatePixCharge,
  onPayWithWallet,
  onGoToOrder,
}: NegotiationRoomScreenProps) {
  const iAmContractor = thread.contractorId === currentUserId;
  const split = calculateSplitFees(thread.currentDailyRate);

  const [messageInput, setMessageInput] = useState('');
  const [blockedWarning, setBlockedWarning] = useState(false);
  const [showCounterModal, setShowCounterModal] = useState(false);
  const [counterValue, setCounterValue] = useState<number>(thread.currentDailyRate);
  const [counterNote, setCounterNote] = useState('');

  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'pix' | 'carteira'>(
    walletBalance >= split.contractorTotal ? 'carteira' : 'pix'
  );
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [needCpfCnpj, setNeedCpfCnpj] = useState(false);
  const [cpfCnpjInput, setCpfCnpjInput] = useState('');
  const [pixCharge, setPixCharge] = useState<PixChargeResponse | null>(null);
  const [copiedPix, setCopiedPix] = useState(false);

  const isPaid = thread.status === 'pago_em_custodia';

  useEffect(() => {
    if (isPaid && showCheckoutModal) {
      setShowCheckoutModal(false);
      setPixCharge(null);
    }
  }, [isPaid, showCheckoutModal]);

  const handleCheckoutConfirm = async () => {
    setCheckoutError('');
    try {
      setCheckoutLoading(true);
      if (paymentMethod === 'carteira') {
        await onPayWithWallet(thread.id);
        setShowCheckoutModal(false);
      } else {
        const res = await onCreatePixCharge(thread.id, cpfCnpjInput.trim() || undefined);
        setPixCharge(res);
        setNeedCpfCnpj(false);
      }
    } catch (err) {
      const e = err as Error & { code?: string };
      if (e.code === 'CPF_CNPJ_REQUIRED') {
        setNeedCpfCnpj(true);
      }
      setCheckoutError(e.message || 'Erro ao iniciar pagamento.');
    } finally {
      setCheckoutLoading(false);
    }
  };

  const handleCopyPix = async () => {
    if (!pixCharge?.pixCopyPaste) return;
    try {
      await navigator.clipboard.writeText(pixCharge.pixCopyPaste);
      setCopiedPix(true);
      setTimeout(() => setCopiedPix(false), 2200);
    } catch {
      // fallback
    }
  };
  const isRejected = thread.status === 'recusado';
  const isMyTurnToRespond =
    (iAmContractor && thread.status === 'aguardando_contratante') ||
    (!iAmContractor && thread.status === 'aguardando_executor');
  const canPayNow =
    iAmContractor &&
    (thread.status === 'aceito_aguardando_pagto' ||
      thread.status === 'aguardando_contratante');

  const handleSendText = () => {
    const trimmed = messageInput.trim();
    if (!trimmed) return;
    if (!isPaid && containsBlockedContact(trimmed)) {
      setBlockedWarning(true);
      return;
    }
    setBlockedWarning(false);
    onSendMessage(thread.id, trimmed);
    setMessageInput('');
  };

  const handleConfirmCounter = () => {
    if (counterValue <= 0) return;
    onSendCounterProposal(
      thread.id,
      counterValue,
      counterNote.trim() || `Enviei uma contraproposta de ${formatBRL(counterValue)} para esta diária.`
    );
    setShowCounterModal(false);
    setCounterNote('');
  };

  const relevantScore = iAmContractor
    ? counterpart.executorScore
    : counterpart.contractorScore;

  return (
    <div className="flex min-h-full flex-col bg-[#F4F6F8]">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white px-4 safe-top pb-3 lg:px-8 lg:py-3">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-2">
          <button
            type="button"
            aria-label="Voltar para negociações"
            onClick={onBack}
            className="inline-flex items-center gap-1 rounded-lg p-1 text-sm font-semibold text-slate-700 hover:bg-slate-100"
          >
            <ArrowLeft className="h-4.5 w-4.5" />
          </button>

          <button
            type="button"
            onClick={() => onOpenProfile(counterpart.id)}
            className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
          >
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-display text-xs font-bold text-white"
              style={{ backgroundColor: counterpart.avatarBg }}
            >
              {counterpart.avatarInitials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <p className="truncate font-display text-sm font-bold text-slate-900">
                  {counterpart.name}
                </p>
                <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-bold text-amber-700 tabular-nums">
                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                  {relevantScore.rating.toFixed(1)}
                </span>
              </div>
              <p className="text-[10px] font-semibold text-slate-500">
                {thread.osCode} ·{' '}
                <span className={iAmContractor ? 'text-blue-700' : 'text-emerald-700'}>
                  {iAmContractor ? 'VOCÊ ESTÁ CONTRATANDO' : 'VOCÊ VAI EXECUTAR'}
                </span>
                {' · '}
                <span className="underline">Ver perfil</span>
              </p>
            </div>
          </button>
        </div>
      </header>

      {/* Split Desktop / Stacked Mobile Body */}
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col lg:grid lg:grid-cols-12 lg:gap-6 lg:px-8 lg:py-6">
        {/* Left: Pinned Deal Card */}
        <div className="border-b border-slate-200 bg-white px-4 py-3 shadow-2xs lg:col-span-5 lg:border-b-0 lg:bg-transparent lg:p-0 lg:shadow-none">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 lg:sticky lg:top-20 lg:bg-white lg:p-5 lg:shadow-2xs">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                {thread.projectName ? `${thread.projectName} · ` : ''}
                {thread.offerLabel}
              </p>
              <p className="mt-0.5 text-xs font-bold text-slate-900">
                {thread.dateLabel} · {thread.timeWindow}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-600">
                {thread.specialty} · {thread.neighborhood}
              </p>
            </div>
            <span
              className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold ${
                isPaid
                  ? 'bg-emerald-100 text-emerald-800'
                  : isRejected
                  ? 'bg-rose-100 text-rose-700'
                  : 'bg-amber-100 text-amber-900'
              }`}
            >
              {isPaid
                ? 'Em custódia'
                : isRejected
                ? 'Recusado'
                : thread.status === 'aceito_aguardando_pagto'
                ? 'Aceito'
                : 'Em negociação'}
            </span>
          </div>

          {/* Transparent 5%/5% Financial Breakdown for current side */}
          <div className="mt-3 rounded-xl border border-slate-200 bg-white p-2.5 text-xs tabular-nums space-y-1">
            <div className="flex justify-between text-slate-600">
              <span>Valor da diária acordável</span>
              <span className="font-bold text-slate-900">{formatBRL(split.dailyRate)}</span>
            </div>
            {iAmContractor ? (
              <>
                <div className="flex justify-between text-slate-500">
                  <span>Taxa de serviço contratante (5%)</span>
                  <span>+ {formatBRL(split.contractorFee)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-100 pt-1 text-sm font-extrabold text-[#0F2942]">
                  <span>Total a pagar (custódia)</span>
                  <span>{formatBRL(split.contractorTotal)}</span>
                </div>
              </>
            ) : (
              <>
                <div className="flex justify-between text-slate-500">
                  <span>Taxa de serviço executor (5%)</span>
                  <span className="text-rose-600">- {formatBRL(split.executorFee)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-100 pt-1 text-sm font-extrabold text-emerald-700">
                  <span>Você recebe líquido</span>
                  <span>{formatBRL(split.executorNet)}</span>
                </div>
              </>
            )}
          </div>

          {/* Contextual Action Buttons */}
          {!isPaid && !isRejected && (
            <div className="mt-3 flex flex-wrap gap-2">
              {canPayNow ? (
                <button
                  type="button"
                  onClick={() => setShowCheckoutModal(true)}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#EA580C] px-3 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#C2410C]"
                >
                  <ShieldCheck className="h-4 w-4" />
                  {thread.status === 'aguardando_contratante'
                    ? `Aceitar e Pagar (${formatBRL(split.contractorTotal)})`
                    : `Pagar em Custódia (${formatBRL(split.contractorTotal)})`}
                </button>
              ) : isMyTurnToRespond ? (
                <button
                  type="button"
                  onClick={() => onAcceptProposal(thread.id)}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Aceitar ({formatBRL(split.executorNet)} líq.)
                </button>
              ) : null}

              {thread.status !== 'aceito_aguardando_pagto' && (
                <button
                  type="button"
                  onClick={() => {
                    setCounterValue(thread.currentDailyRate);
                    setShowCounterModal(true);
                  }}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50"
                >
                  Contrapropor
                </button>
              )}

              {isMyTurnToRespond && (
                <button
                  type="button"
                  onClick={() => onRejectProposal(thread.id)}
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                >
                  Recusar
                </button>
              )}
            </div>
          )}

          {isPaid && (
            <button
              type="button"
              onClick={() => onGoToOrder(thread.osCode)}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] py-2.5 text-xs font-bold text-white"
            >
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              Pagamento garantido · Abrir OS na Agenda
            </button>
          )}
        </div>
      </div>

        {/* Right: Chat Messages + Composer */}
        <div className="flex flex-1 flex-col lg:col-span-7 lg:overflow-hidden lg:rounded-2xl lg:border lg:border-slate-200 lg:bg-white lg:min-h-[540px]">
          <div className="flex-1 space-y-3 p-4 lg:p-5">
        <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-600">
          <p className="font-bold text-slate-800">Escopo combinado:</p>
          <p className="mt-0.5">{thread.scope}</p>
          <p className="mt-1 text-[11px] text-slate-500">Apoio: {thread.materialsNote}</p>
        </div>

        {thread.messages.map((msg) => {
          const isMe = msg.senderId === currentUserId;
          if (msg.type === 'system') {
            return (
              <div
                key={msg.id}
                className="mx-auto max-w-[90%] rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-center text-[11px] font-medium text-emerald-800"
              >
                {msg.text}
              </div>
            );
          }

          return (
            <div key={msg.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
              <div
                className={`max-w-[84%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-2xs ${
                  isMe
                    ? 'rounded-br-sm bg-[#0F2942] text-white'
                    : 'rounded-bl-sm border border-slate-200 bg-white text-slate-800'
                }`}
              >
                {msg.type === 'proposal' && msg.proposalAmount && (
                  <div
                    className={`mb-1.5 inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                      isMe ? 'bg-white/15 text-orange-300' : 'bg-orange-50 text-[#C2410C]'
                    }`}
                  >
                    <DollarSign className="h-3 w-3" />
                    Proposta formal: {formatBRL(msg.proposalAmount)}
                  </div>
                )}
                <p>{msg.text}</p>
              </div>
              <span className="mt-1 px-1 text-[10px] text-slate-400 tabular-nums">
                {isMe ? 'Você' : msg.senderName} · {msg.timestamp}
              </span>
            </div>
          );
        })}

        {!isPaid && (
          <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-100/80 p-2.5 text-[11px] text-slate-600">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
            <span>
              Telefone e endereço exato da obra são liberados automaticamente após a confirmação do
              pagamento em custódia.
            </span>
          </div>
        )}

        {blockedWarning && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>
              Para proteger o pagamento em custódia e a reputação dos dois lados, números de
              telefone, WhatsApp e chaves Pix ficam bloqueados antes da confirmação do acordo.
            </span>
          </div>
        )}
      </div>

      {/* Chat Composer */}
      {!isRejected && (
        <div className="sticky bottom-0 z-20 border-t border-slate-200 bg-white px-3 py-2.5 safe-bottom">
          <div className="flex items-center gap-2">
            {!isPaid && (
              <button
                type="button"
                title="Enviar contraproposta de valor"
                onClick={() => {
                  setCounterValue(thread.currentDailyRate);
                  setShowCounterModal(true);
                }}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-slate-50 text-[#0F2942] hover:bg-slate-100"
              >
                <DollarSign className="h-4.5 w-4.5" />
              </button>
            )}
            <input
              type="text"
              value={messageInput}
              onChange={(e) => setMessageInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSendText();
              }}
              placeholder="Escrever mensagem na negociação..."
              className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-xs text-slate-900 focus:border-[#0F2942] focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              onClick={handleSendText}
              aria-label="Enviar mensagem"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-white hover:bg-[#163A5C]"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
        </div>
      </div>

      {/* Counter-Proposal Modal */}
      {showCounterModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 sm:items-center sm:p-4">
          <div className="w-full max-w-[430px] rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900">
                Enviar Contraproposta
              </h3>
              <button
                type="button"
                aria-label="Fechar modal de contraproposta"
                onClick={() => setShowCounterModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4">
              <label className="text-xs font-semibold text-slate-700">
                Novo valor da diária (R$)
              </label>
              <div className="mt-1.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCounterValue((v) => Math.max(40, v - 20))}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold text-slate-700"
                >
                  -20
                </button>
                <input
                  type="number"
                  value={counterValue}
                  onChange={(e) => setCounterValue(Math.max(0, Number(e.target.value)))}
                  className="flex-1 rounded-xl border border-[#0F2942] py-2 text-center font-display text-lg font-extrabold text-[#0F2942] tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => setCounterValue((v) => v + 20)}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold text-slate-700"
                >
                  +20
                </button>
              </div>

              {(() => {
                const preview = calculateSplitFees(counterValue);
                return (
                  <div className="mt-3 rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs tabular-nums">
                    {iAmContractor ? (
                      <p className="text-slate-700">
                        Você pagará <strong>{formatBRL(preview.contractorTotal)}</strong> (diária{' '}
                        {formatBRL(preview.dailyRate)} + 5% taxa {formatBRL(preview.contractorFee)}).
                      </p>
                    ) : (
                      <p className="text-emerald-800">
                        Você receberá líquido{' '}
                        <strong>{formatBRL(preview.executorNet)}</strong> (diária{' '}
                        {formatBRL(preview.dailyRate)} − 5% taxa {formatBRL(preview.executorFee)}).
                      </p>
                    )}
                  </div>
                );
              })()}

              <label className="mt-3 block text-xs font-semibold text-slate-700">
                Justificativa rápida (opcional)
              </label>
              <input
                type="text"
                value={counterNote}
                onChange={(e) => setCounterNote(e.target.value)}
                placeholder="Ex: Inclui escada 7m e deslocamento..."
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
              />
            </div>

            <button
              type="button"
              onClick={handleConfirmCounter}
              className="mt-4 w-full rounded-xl bg-[#EA580C] py-3.5 text-sm font-bold text-white hover:bg-[#C2410C]"
            >
              Enviar Contraproposta
            </button>
          </div>
        </div>
      )}

      {/* Screen 08 — Checkout & Escrow Payment Modal */}
      {showCheckoutModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/65 sm:items-center sm:p-4">
          <div className="w-full max-w-[430px] rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                  Pagamento em Custódia (Escrow)
                </p>
                <h3 className="font-display text-base font-extrabold text-slate-900">
                  Confirmar Contratação · {thread.osCode}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Fechar checkout"
                onClick={() => setShowCheckoutModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs tabular-nums space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-600">Diária acordada ({counterpart.shortName})</span>
                <span className="font-semibold">{formatBRL(split.dailyRate)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Taxa de serviço plataforma (5%)</span>
                <span className="font-semibold">+ {formatBRL(split.contractorFee)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-1.5 text-sm font-extrabold text-[#0F2942]">
                <span>Total em custódia</span>
                <span>{formatBRL(split.contractorTotal)}</span>
              </div>
            </div>

            {pixCharge ? (
              <div className="mt-4 space-y-3 text-center">
                {pixCharge.qrCodeImage && (
                  <div className="mx-auto inline-block rounded-2xl border border-slate-200 bg-white p-3 shadow-xs">
                    <img
                      src={`data:image/png;base64,${pixCharge.qrCodeImage}`}
                      alt="QR Code Pix Asaas"
                      className="h-44 w-44 object-contain"
                    />
                  </div>
                )}

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-left">
                  <p className="text-[10px] font-bold uppercase text-slate-500">
                    Pix Copia e Cola (Asaas)
                  </p>
                  <p className="mt-1 truncate font-mono text-[11px] text-slate-700">
                    {pixCharge.pixCopyPaste}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleCopyPix}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F2942] py-3 text-xs font-bold text-white hover:bg-[#163A5C]"
                >
                  {copiedPix ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-400" />
                      Código Pix copiado!
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      Copiar Código Pix
                    </>
                  )}
                </button>

                <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-[11px] font-semibold text-emerald-800">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600" />
                  Aguardando confirmação automática do Pix pelo Asaas...
                </div>
              </div>
            ) : (
              <>
                <p className="mt-4 text-xs font-bold text-slate-800">Forma de Pagamento</p>
                <div className="mt-2 space-y-2">
                  <button
                    type="button"
                    disabled={walletBalance < split.contractorTotal}
                    onClick={() => setPaymentMethod('carteira')}
                    className={`flex w-full items-center justify-between rounded-xl border p-3 text-left transition ${
                      paymentMethod === 'carteira'
                        ? 'border-[#0F2942] bg-[#0F2942]/[0.04]'
                        : 'border-slate-200'
                    } ${walletBalance < split.contractorTotal ? 'cursor-not-allowed opacity-50' : ''}`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Wallet className="h-5 w-5 text-emerald-600" />
                      <div>
                        <p className="text-xs font-bold text-slate-900">Usar Saldo da Carteira</p>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          Disponível: {formatBRL(walletBalance)}
                          {walletBalance < split.contractorTotal && ' (insuficiente)'}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`h-4 w-4 rounded-full border-2 ${
                        paymentMethod === 'carteira'
                          ? 'border-[#EA580C] bg-[#EA580C]'
                          : 'border-slate-300'
                      }`}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('pix')}
                    className={`flex w-full items-center justify-between rounded-xl border p-3 text-left transition ${
                      paymentMethod === 'pix'
                        ? 'border-[#0F2942] bg-[#0F2942]/[0.04]'
                        : 'border-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <QrCode className="h-5 w-5 text-[#0F2942]" />
                      <div>
                        <p className="text-xs font-bold text-slate-900">Pix Instantâneo (Asaas)</p>
                        <p className="text-[11px] text-slate-500">
                          QR Code + confirmação automática em segundos
                        </p>
                      </div>
                    </div>
                    <span
                      className={`h-4 w-4 rounded-full border-2 ${
                        paymentMethod === 'pix'
                          ? 'border-[#EA580C] bg-[#EA580C]'
                          : 'border-slate-300'
                      }`}
                    />
                  </button>

                  <button
                    type="button"
                    disabled
                    className="flex w-full cursor-not-allowed items-center justify-between rounded-xl border border-slate-200 p-3 text-left opacity-55"
                  >
                    <div className="flex items-center gap-2.5">
                      <CreditCard className="h-5 w-5 text-slate-500" />
                      <div>
                        <p className="text-xs font-bold text-slate-700">Cartão de Crédito</p>
                        <p className="text-[11px] text-slate-500">Em breve via intermediadora</p>
                      </div>
                    </div>
                    <span className="h-4 w-4 rounded-full border-2 border-slate-300" />
                  </button>
                </div>

                {needCpfCnpj && paymentMethod === 'pix' && (
                  <div className="mt-3">
                    <label className="block text-xs font-bold text-slate-700">
                      CPF ou CNPJ do pagador (obrigatório no Asaas)
                    </label>
                    <input
                      type="text"
                      value={cpfCnpjInput}
                      onChange={(e) => setCpfCnpjInput(e.target.value)}
                      placeholder="000.000.000-00 ou 00.000.000/0001-00"
                      className="mt-1 w-full rounded-xl border border-[#0F2942] px-3 py-2 text-xs tabular-nums text-slate-900"
                    />
                  </div>
                )}

                {checkoutError && (
                  <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                    {checkoutError}
                  </p>
                )}

                <div className="mt-3 flex items-start gap-2 rounded-xl bg-emerald-50 border border-emerald-200 p-2.5 text-[11px] text-emerald-900">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>
                    O valor fica retido em custódia segura e só é liberado após o check-out e sua
                    confirmação da conclusão do serviço.
                  </span>
                </div>

                <button
                  type="button"
                  disabled={checkoutLoading}
                  onClick={handleCheckoutConfirm}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#EA580C] py-3.5 text-sm font-bold text-white hover:bg-[#C2410C] disabled:opacity-60"
                >
                  {checkoutLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {paymentMethod === 'pix' ? 'Gerando Pix no Asaas...' : 'Confirmando...'}
                    </>
                  ) : paymentMethod === 'pix' ? (
                    `Gerar QR Code Pix (${formatBRL(split.contractorTotal)})`
                  ) : (
                    `Pagar com Saldo (${formatBRL(split.contractorTotal)})`
                  )}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
