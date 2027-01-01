export type AccountKind = 'autonomo' | 'empresa';

export type Specialty =
  | 'CFTV IP'
  | 'CFTV Analógico'
  | 'Redes / Cabeamento'
  | 'Controle de Acesso'
  | 'Cerca Elétrica'
  | 'Alarme Monitorado'
  | 'Portão Automático'
  | 'Interfonia'
  | 'Portaria Remota'
  | 'Fibra Óptica'
  | 'Incêndio (SDAI)'
  | 'Cabeamento';

export type SegmentTag =
  | 'Corporativo'
  | 'Condominial'
  | 'Residencial'
  | 'Industrial / Galpões'
  | 'Comercial / Varejo'
  | 'Obras / Infraestrutura';

export interface CertificateItem {
  id: string;
  code: string;     // Ex: "NR-10", "NR-35", "Intelbras"
  name: string;     // Ex: "Segurança em Eletricidade"
  verified: boolean;
  fileName?: string;
}

export interface ServiceOfferOption {
  id: string;
  label: string;        // Ex: "Diária Individual" ou "Dupla de Instalação (2 técnicos)"
  teamSize: number;     // 1, 2, 3...
  dailyRate: number;    // Valor base acordável
  includes: string;     // Ex: "Ferramentas + carro" ou "2 técnicos + veículo + escada 7m"
}

export interface PortfolioItem {
  id: string;
  title: string;
  category: Specialty;
  imageUrl: string;
  dateLabel: string;
  verifiedOnPlatform: boolean;
  clientName?: string;
  location: string;
}

export interface ReviewItem {
  id: string;
  authorId: string;
  authorName: string;
  authorKind: AccountKind;
  roleEvaluated: 'executor' | 'contratante';
  rating: number;
  dateLabel: string;
  serviceSummary: string;
  comment: string;
  criteria: { label: string; score: number }[];
}

export interface PartnerHistoryItem {
  partnerId: string;
  partnerName: string;
  partnerKind: AccountKind;
  jobsCount: number;
  avgRating: number;
  relation: 'executou_para' | 'contratou';
}

export interface ProfessionalProfile {
  id: string;
  name: string;
  shortName: string;
  kind: AccountKind;
  documentLabel: string; // "MEI Verificado" | "CNPJ Verificado"
  avatarInitials: string;
  avatarBg: string;
  neighborhood: string;
  city: string;
  distanceKm: number;
  bio: string;
  verified: boolean;
  availableToday: boolean;
  availableDates: string[]; // 'Hoje', 'Amanhã', 'Sáb 16/05', etc.
  availableSlotsLabel: string; // Ex: "Livre hoje" ou "4 técnicos livres hoje"
  availableTechnicians?: number; // Para empresas: quantos técnicos disponíveis (1..N)
  perTechnicianRate?: number; // Para empresas: valor da diária por cada técnico
  specialties: Specialty[];
  segments?: SegmentTag[];
  certificates?: CertificateItem[];
  badges: string[]; // NR-10, NR-35, Veículo Próprio, Escada 7m...
  offers: ServiceOfferOption[];
  // Reputação dupla
  executorScore: {
    rating: number;
    completedJobs: number;
    punctualityPct: number;
  };
  contractorScore: {
    rating: number;
    hiredJobs: number;
    onTimePaymentPct: number;
  };
  portfolio: PortfolioItem[];
  partnerHistory: PartnerHistoryItem[];
  reviews: ReviewItem[];
  isFavorite?: boolean;
}

export type NegotiationStatus =
  | 'aguardando_executor'
  | 'aguardando_contratante'
  | 'aceito_aguardando_pagto'
  | 'pago_em_custodia'
  | 'recusado';

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: string;
  type: 'text' | 'proposal' | 'system';
  proposalAmount?: number;
}

export interface NegotiationThread {
  id: string;
  osCode: string;
  projectName?: string;
  contractorId: string;
  executorId: string;
  offerLabel: string;
  teamSize: number;
  dateLabel: string;
  timeWindow: string;
  neighborhood: string;
  fullAddress: string; // liberado só após pagamento
  specialty: Specialty;
  scope: string;
  materialsNote: string;
  currentDailyRate: number; // valor base acordado/proposto (sobre o qual incide 5% de cada lado)
  status: NegotiationStatus;
  messages: ChatMessage[];
}

export type ServiceOrderStatus =
  | 'confirmado'
  | 'a_caminho'
  | 'checkin_feito'
  | 'fotos_enviadas'
  | 'concluido'
  | 'em_mediacao';

export interface ServiceOrder {
  id: string;
  osCode: string;
  projectName?: string;
  contractorId: string;
  executorId: string;
  offerLabel: string;
  teamSize: number;
  dateLabel: string;
  timeWindow: string;
  neighborhood: string;
  fullAddress: string;
  specialty: Specialty;
  scope: string;
  dailyRate: number;
  status: ServiceOrderStatus;
  checkinTime?: string;
  evidencePhotos: string[];
  contractorReviewed: boolean;
  executorReviewed: boolean;
  paidWith: 'pix' | 'carteira' | 'cartao';
}

export interface WalletTransaction {
  id: string;
  dateLabel: string;
  title: string;
  subtitle: string;
  kind: 'entrada' | 'saida' | 'custodia_receber' | 'custodia_pago' | 'saque';
  grossAmount: number;
  feeAmount: number;
  netAmount: number;
  osCode?: string;
}

export type MainTab = 'explorar' | 'agenda' | 'negociacoes' | 'carteira' | 'perfil';
