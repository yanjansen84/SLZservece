export const PLATFORM_FEE_RATE = 0.05; // 5% de cada lado (total 10%)

export interface FeeBreakdown {
  dailyRate: number;
  contractorFee: number;
  contractorTotal: number;
  executorFee: number;
  executorNet: number;
  platformTotalRevenue: number;
}

export function calculateSplitFees(dailyRate: number): FeeBreakdown {
  const safeRate = Math.max(0, Number(dailyRate) || 0);
  const contractorFee = Math.round(safeRate * PLATFORM_FEE_RATE * 100) / 100;
  const executorFee = Math.round(safeRate * PLATFORM_FEE_RATE * 100) / 100;
  const contractorTotal = Math.round((safeRate + contractorFee) * 100) / 100;
  const executorNet = Math.round((safeRate - executorFee) * 100) / 100;
  const platformTotalRevenue = Math.round((contractorFee + executorFee) * 100) / 100;

  return {
    dailyRate: safeRate,
    contractorFee,
    contractorTotal,
    executorFee,
    executorNet,
    platformTotalRevenue,
  };
}

export function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export function formatTeamSelectionLabel(count: number, maxAvailable?: number): string {
  if (count <= 1) return '1 técnico da empresa';
  if (maxAvailable && count === maxAvailable) {
    if (count === 2) return 'Equipe inteira (Dupla · 2 técnicos)';
    if (count === 3) return 'Equipe inteira (Trio · 3 técnicos)';
    return `Equipe inteira (${count} técnicos)`;
  }
  if (count === 2) return 'Dupla (2 técnicos)';
  if (count === 3) return 'Trio (3 técnicos)';
  return `${count} técnicos da empresa`;
}

export function containsBlockedContact(text: string): boolean {
  const cleaned = text.toLowerCase();
  const phonePattern = /(\(?\d{2}\)?\s?9?\d{4}[-.\s]?\d{4})|(\b9\d{8}\b)/;
  const keywords = ['whatsapp', 'zap', 'pix fora', 'por fora', 'meu numero', 'meu número', 'me liga', 'instagram', '@gmail', '@hotmail'];
  return phonePattern.test(cleaned) || keywords.some((k) => cleaned.includes(k));
}
