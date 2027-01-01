import { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Building,
  CheckCircle2,
  Compass,
  Lock,
  QrCode,
  ShieldCheck,
  X,
} from 'lucide-react';
import { WalletTransaction } from '../types';
import { formatBRL } from '../utils/finance';

interface WalletScreenProps {
  availableBalance: number;
  savedPixKey: string;
  transactions: WalletTransaction[];
  onWithdrawPix: (amount: number, pixKey: string) => Promise<void>;
  onGoHire: () => void;
}

export function WalletScreen({
  availableBalance,
  savedPixKey,
  transactions,
  onWithdrawPix,
  onGoHire,
}: WalletScreenProps) {
  const [filter, setFilter] = useState<'todas' | 'entradas' | 'saidas' | 'custodia'>('todas');
  const [showPixModal, setShowPixModal] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState<number>(Math.min(100, availableBalance));
  const [pixKey, setPixKey] = useState(savedPixKey);
  const [pixSuccess, setPixSuccess] = useState(false);
  const [pixError, setPixError] = useState('');

  const escrowIncoming = transactions
    .filter((t) => t.kind === 'custodia_receber')
    .reduce((acc, t) => acc + t.netAmount, 0);

  const escrowOutgoing = transactions
    .filter((t) => t.kind === 'custodia_pago')
    .reduce((acc, t) => acc + Math.abs(t.netAmount), 0);

  const visibleTx = transactions.filter((t) => {
    if (filter === 'entradas') return t.kind === 'entrada';
    if (filter === 'saidas') return t.kind === 'saida' || t.kind === 'saque';
    if (filter === 'custodia')
      return t.kind === 'custodia_receber' || t.kind === 'custodia_pago';
    return true;
  });

  const handleConfirmWithdraw = async () => {
    if (withdrawAmount <= 0 || withdrawAmount > availableBalance) {
      setPixError('Informe um valor válido dentro do seu saldo disponível.');
      return;
    }
    if (!pixKey.trim()) {
      setPixError('Informe sua chave Pix de mesma titularidade (CPF/CNPJ).');
      return;
    }
    setPixError('');
    try {
      await onWithdrawPix(withdrawAmount, pixKey.trim());
      setPixSuccess(true);
      setTimeout(() => {
        setPixSuccess(false);
        setShowPixModal(false);
      }, 1300);
    } catch (err) {
      setPixError(err instanceof Error ? err.message : 'Erro ao solicitar saque.');
    }
  };

  return (
    <div className="flex flex-col pb-6">
      <header className="bg-[#0F2942] px-4 safe-top pb-6 text-white lg:px-8 lg:py-7">
        <div className="mx-auto w-full max-w-6xl lg:flex lg:items-end lg:justify-between lg:gap-6">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="font-display text-lg font-extrabold lg:text-2xl">
                Carteira Unificada
              </h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-semibold text-emerald-300">
                <ShieldCheck className="h-3 w-3" />
                Subconta Intermediadora
              </span>
            </div>

            <div className="mt-4">
              <p className="text-xs text-slate-300">
                Saldo disponível (saque ou novas contratações)
              </p>
              <p className="mt-1 font-display text-3xl font-extrabold tracking-tight tabular-nums lg:text-4xl">
                {formatBRL(availableBalance)}
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5 lg:mt-0 lg:w-96">
            <button
              type="button"
              disabled={availableBalance <= 0}
              onClick={() => {
                setWithdrawAmount(availableBalance);
                setShowPixModal(true);
              }}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-[#EA580C] py-2.5 px-4 text-xs font-bold text-white shadow-xs hover:bg-[#C2410C] disabled:opacity-50"
            >
              <QrCode className="h-4 w-4" />
              Sacar via Pix
            </button>
            <button
              type="button"
              onClick={onGoHire}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-white/12 border border-white/15 py-2.5 px-4 text-xs font-bold text-white hover:bg-white/20"
            >
              <Compass className="h-4 w-4" />
              Contratar com Saldo
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-6xl space-y-4 p-4 lg:px-8 lg:py-6">
        {/* Escrow Overview Tiles */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-emerald-200 bg-white p-3.5">
            <div className="flex items-center gap-1 text-[11px] font-bold text-emerald-700">
              <Lock className="h-3.5 w-3.5" />
              Custódia a Receber
            </div>
            <p className="mt-1.5 font-display text-lg font-extrabold text-slate-900 tabular-nums">
              {formatBRL(escrowIncoming)}
            </p>
            <p className="mt-0.5 text-[10px] text-slate-500">Serviços em execução</p>
          </div>

          <div className="rounded-2xl border border-blue-200 bg-white p-3.5">
            <div className="flex items-center gap-1 text-[11px] font-bold text-blue-700">
              <Lock className="h-3.5 w-3.5" />
              Custódia Contratada
            </div>
            <p className="mt-1.5 font-display text-lg font-extrabold text-slate-900 tabular-nums">
              {formatBRL(escrowOutgoing)}
            </p>
            <p className="mt-0.5 text-[10px] text-slate-500">Reservado p/ parceiros</p>
          </div>
        </div>

        {/* Intermediadora Transparency Notice */}
        <div className="flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 text-xs text-slate-600">
          <Building className="mt-0.5 h-4 w-4 shrink-0 text-[#0F2942]" />
          <p className="leading-relaxed">
            <strong className="text-slate-900">Split automático 5% / 5% via intermediadora:</strong>{' '}
            o saldo ganho em serviços fica disponível na sua subconta e pode ser sacado via Pix ou
            usado diretamente para pagar colegas e equipes sem precisar fazer novo Pix.
          </p>
        </div>

        {/* Ledger Filters */}
        <div>
          <h2 className="font-display text-sm font-extrabold text-slate-900">Extrato Financeiro</h2>
          <div className="mt-2 grid grid-cols-4 rounded-xl bg-slate-200/70 p-1">
            {[
              { id: 'todas' as const, label: 'Todas' },
              { id: 'entradas' as const, label: 'Entradas' },
              { id: 'saidas' as const, label: 'Saídas' },
              { id: 'custodia' as const, label: 'Custódia' },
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

          <div className="mt-3 space-y-2.5">
            {visibleTx.map((tx) => {
              const isPositive = tx.netAmount > 0;
              const isEscrow =
                tx.kind === 'custodia_receber' || tx.kind === 'custodia_pago';
              return (
                <div
                  key={tx.id}
                  className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                        isEscrow
                          ? 'bg-amber-50 text-amber-700'
                          : isPositive
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {isEscrow ? (
                        <Lock className="h-4 w-4" />
                      ) : isPositive ? (
                        <ArrowDownLeft className="h-4 w-4" />
                      ) : (
                        <ArrowUpRight className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900">{tx.title}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">{tx.subtitle}</p>
                      <p className="mt-0.5 text-[10px] text-slate-400 tabular-nums">
                        {tx.dateLabel}
                        {tx.feeAmount > 0 && ` · Taxa 5%: ${formatBRL(tx.feeAmount)}`}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right tabular-nums">
                    <p
                      className={`font-display text-sm font-extrabold ${
                        isEscrow
                          ? 'text-amber-700'
                          : isPositive
                          ? 'text-emerald-700'
                          : 'text-slate-900'
                      }`}
                    >
                      {isPositive ? '+' : ''}
                      {formatBRL(tx.netAmount)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Pix Withdraw Modal */}
      {showPixModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 sm:items-center sm:p-4">
          <div className="w-full max-w-[430px] rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900">Sacar via Pix</h3>
              <button
                type="button"
                onClick={() => setShowPixModal(false)}
                className="rounded-lg p-1 text-slate-400"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {pixSuccess ? (
              <div className="py-8 text-center">
                <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
                <p className="mt-2 font-display text-base font-bold text-slate-900">
                  Pix enviado com sucesso!
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Processado via subconta da intermediadora.
                </p>
              </div>
            ) : (
              <>
                <div className="mt-4 space-y-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-700">
                      Valor do saque (Disponível: {formatBRL(availableBalance)})
                    </label>
                    <input
                      type="number"
                      max={availableBalance}
                      min={1}
                      value={withdrawAmount}
                      onChange={(e) => setWithdrawAmount(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-[#0F2942] px-3 py-2.5 font-display text-lg font-extrabold text-[#0F2942] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700">
                      Chave Pix (mesma titularidade CPF/CNPJ)
                    </label>
                    <input
                      type="text"
                      value={pixKey}
                      onChange={(e) => setPixKey(e.target.value)}
                      placeholder="CPF, CNPJ, e-mail ou chave aleatória"
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                    />
                  </div>
                  {pixError && <p className="text-xs font-medium text-rose-600">{pixError}</p>}
                </div>

                <button
                  type="button"
                  onClick={handleConfirmWithdraw}
                  className="mt-4 w-full rounded-xl bg-[#EA580C] py-3.5 text-sm font-bold text-white"
                >
                  Confirmar Saque ({formatBRL(withdrawAmount)})
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
