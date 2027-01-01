import { CertificateItem, SegmentTag, Specialty } from '../types';

export const ALL_SPECIALTIES: Specialty[] = [
  'CFTV IP',
  'Redes / Cabeamento',
  'Controle de Acesso',
  'Cerca Elétrica',
  'Alarme Monitorado',
  'Portão Automático',
  'Interfonia',
  'Portaria Remota',
  'CFTV Analógico',
  'Fibra Óptica',
  'Incêndio (SDAI)',
];

export const ALL_SEGMENTS: SegmentTag[] = [
  'Corporativo',
  'Condominial',
  'Residencial',
  'Industrial / Galpões',
  'Comercial / Varejo',
  'Obras / Infraestrutura',
];

export const COMMON_CERTIFICATES: Omit<CertificateItem, 'verified' | 'fileName'>[] = [
  { id: 'nr10', code: 'NR-10', name: 'Segurança em Instalações Elétricas' },
  { id: 'nr35', code: 'NR-35', name: 'Trabalho em Altura' },
  { id: 'nr18', code: 'NR-18', name: 'Segurança na Construção Civil' },
  { id: 'nr06', code: 'NR-06', name: 'Uso de EPIs' },
  { id: 'intelbras', code: 'Intelbras', name: 'Certificação Técnica Intelbras' },
  { id: 'hikvision', code: 'Hikvision', name: 'Certificação Hikvision / Dahua' },
  { id: 'cft', code: 'CFT / CREA', name: 'Registro Técnico Profissional' },
];

export const COMMON_GEAR: string[] = [
  'Veículo Próprio',
  'Escada Extensível',
  'Ferramentas Completas',
  'Martelete / Furadeira',
  'Testador CFTV',
  'Certificadora de Rede',
  'EPIs Completos',
];
