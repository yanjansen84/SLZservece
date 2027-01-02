import { supabase } from '../lib/supabase';
import {
  AccountKind,
  CertificateItem,
  ChatMessage,
  NegotiationThread,
  PortfolioItem,
  ProfessionalProfile,
  ReviewItem,
  SegmentTag,
  ServiceOrder,
  Specialty,
  WalletTransaction,
} from '../types';

export interface RegisterPayload {
  email: string;
  password?: string;
  whatsapp: string;
  fullName: string;
  kind: AccountKind;
  documentNumber: string;
  neighborhood: string;
  dailyRate: number;
  teamCount: number;
  specialties: Specialty[];
  segments: SegmentTag[];
  gear: string[];
  certificates: (CertificateItem & { file?: File })[];
  kycFile?: File | null;
}

export interface MarketplaceSnapshot {
  hasOwnProfile: boolean;
  ownPixKey: string;
  profiles: ProfessionalProfile[];
  negotiations: NegotiationThread[];
  orders: ServiceOrder[];
  transactions: WalletTransaction[];
}

const SAFE_PROFILE_COLUMNS =
  'id, name, short_name, kind, document_verified, avatar_url, avatar_initials, avatar_bg, bio, neighborhood, city, available_today, available_dates, available_technicians, per_technician_rate, specialties, segments, gear_badges, created_at';

const SAFE_NEGOTIATION_COLUMNS =
  'id, os_code, project_name, contractor_id, executor_id, offer_label, team_size, date_label, time_window, neighborhood, specialty, scope, materials_note, current_daily_rate, status, created_at, updated_at';

const SAFE_ORDER_COLUMNS =
  'id, negotiation_id, os_code, project_name, contractor_id, executor_id, offer_label, team_size, date_label, time_window, neighborhood, full_address, specialty, scope, daily_rate, contractor_fee, executor_fee, contractor_total, executor_net, status, checkin_at, evidence_photos, paid_with, dispute_reason, created_at, completed_at';

function sanitizeErrorMessage(rawMessage?: string): string {
  if (!rawMessage) return 'Não foi possível concluir a operação. Tente novamente.';
  const lower = rawMessage.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'E-mail ou senha incorretos.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Confirme seu e-mail pelo link enviado antes de entrar.';
  }
  if (lower.includes('user already registered')) {
    return 'Este e-mail já possui cadastro. Faça login ou recupere sua senha.';
  }
  if (lower.includes('password should be at least')) {
    return 'A senha precisa ter pelo menos 6 caracteres.';
  }
  if (lower.includes('provider is not enabled')) {
    return 'O provedor Google ainda precisa ser ativado no painel Authentication → Providers do Supabase.';
  }
  if (lower.includes('saldo insuficiente')) {
    return 'Saldo insuficiente na carteira para esta operação.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Muitas tentativas em sequência. Aguarde alguns instantes e tente novamente.';
  }
  return 'Ocorreu um erro ao processar sua solicitação. Verifique os dados e tente novamente.';
}

function formatTimeShort(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '--:--';
  }
}

function formatDateShort(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  } catch {
    return '';
  }
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
}

async function persistProfileRecords(
  userId: string,
  payload: RegisterPayload,
  avatarUrl?: string | null
): Promise<void> {
  if (!supabase) throw new Error('Serviço indisponível.');

  const cleanName =
    payload.fullName.trim() ||
    (payload.kind === 'empresa' ? 'Empresa Parceira' : 'Profissional SLZ');
  const parts = cleanName.split(' ').filter(Boolean);
  const shortName = parts[0] || cleanName;
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
      : cleanName.slice(0, 2).toUpperCase();

  const specialtiesFinal: Specialty[] =
    payload.specialties.length > 0 ? payload.specialties : ['CFTV IP'];
  const bio = `${
    payload.kind === 'empresa'
      ? `Empresa especializada em ${specialtiesFinal.slice(0, 3).join(', ')} com equipe de até ${payload.teamCount} técnicos.`
      : `Técnico autônomo especializado em ${specialtiesFinal.slice(0, 3).join(', ')}.`
  } Atuação em ${payload.segments.join(', ') || 'segurança eletrônica'}.`;

  // 1. Perfil público (sem CPF/CNPJ nem e-mail/WhatsApp)
  const { error: profErr } = await supabase.from('profiles').upsert({
    id: userId,
    name: cleanName,
    short_name: shortName,
    kind: payload.kind,
    avatar_url: avatarUrl ?? null,
    avatar_initials: initials,
    avatar_bg: payload.kind === 'empresa' ? '#1D4ED8' : '#0F2942',
    bio,
    neighborhood: payload.neighborhood.trim() || 'Renascença',
    city: 'São Luís - MA',
    available_today: true,
    available_dates: ['Hoje', 'Amanhã'],
    available_technicians: payload.kind === 'empresa' ? payload.teamCount : 1,
    per_technician_rate: payload.dailyRate,
    specialties: specialtiesFinal,
    segments: payload.segments,
    gear_badges: payload.gear,
  });

  if (profErr) throw new Error(sanitizeErrorMessage(profErr.message));

  // 2. Upload KYC opcional no bucket privado kyc_docs
  let kycDocPath: string | null = null;
  if (payload.kycFile) {
    const path = `${userId}/kyc-${Date.now()}-${sanitizeFileName(payload.kycFile.name)}`;
    const { error: upErr } = await supabase.storage
      .from('kyc_docs')
      .upload(path, payload.kycFile, { upsert: true });
    if (!upErr) kycDocPath = path;
  }

  // 3. Dados privados (CPF/CNPJ, e-mail, WhatsApp, KYC) — RLS restrito ao dono
  const { error: privErr } = await supabase.from('profile_private_settings').upsert({
    profile_id: userId,
    email: payload.email.trim(),
    whatsapp: payload.whatsapp.trim() || null,
    document_number: payload.documentNumber.trim() || null,
    kyc_doc_path: kycDocPath,
    kyc_status: kycDocPath ? 'em_analise' : 'pendente',
  });
  if (privErr) throw new Error(sanitizeErrorMessage(privErr.message));

  // 4. Certificados + upload de arquivos no bucket privado certificates
  if (payload.certificates.length > 0) {
    const certRows: {
      profile_id: string;
      code: string;
      name: string;
      file_path: string | null;
    }[] = [];

    for (const c of payload.certificates) {
      let filePath: string | null = null;
      if (c.file) {
        const path = `${userId}/cert-${Date.now()}-${sanitizeFileName(c.file.name)}`;
        const { error: certUpErr } = await supabase.storage
          .from('certificates')
          .upload(path, c.file, { upsert: true });
        if (!certUpErr) filePath = path;
      }
      certRows.push({
        profile_id: userId,
        code: c.code,
        name: c.name,
        file_path: filePath,
      });
    }

    await supabase.from('profile_certificates').insert(certRows);
  }
}

export async function signUpWithSupabase(payload: RegisterPayload): Promise<{
  userId: string;
  needsEmailConfirmation: boolean;
}> {
  if (!supabase) throw new Error('Configuração do Supabase ausente.');
  if (!payload.password || payload.password.length < 6) {
    throw new Error('A senha precisa ter pelo menos 6 caracteres.');
  }

  const { data: authData, error: authError } = await supabase.auth.signUp({
    email: payload.email.trim(),
    password: payload.password,
    options: {
      emailRedirectTo: window.location.origin,
      data: {
        name: payload.fullName.trim(),
        kind: payload.kind,
      },
    },
  });

  if (authError) throw new Error(sanitizeErrorMessage(authError.message));
  if (!authData.user) throw new Error('Não foi possível criar sua conta.');

  const userId = authData.user.id;
  const hasActiveSession = Boolean(authData.session);

  if (hasActiveSession) {
    await persistProfileRecords(userId, payload);
  }

  return {
    userId,
    needsEmailConfirmation: !hasActiveSession,
  };
}

export async function completeOAuthProfileInSupabase(
  userId: string,
  payload: RegisterPayload,
  avatarUrl?: string | null
): Promise<void> {
  await persistProfileRecords(userId, payload, avatarUrl);
}

export async function signInWithSupabase(email: string, password: string): Promise<string> {
  if (!supabase) throw new Error('Configuração do Supabase ausente.');
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) throw new Error(sanitizeErrorMessage(error.message));
  if (!data.user) throw new Error('Não foi possível autenticar.');
  return data.user.id;
}

export async function signInWithGoogleSupabase(): Promise<void> {
  if (!supabase) throw new Error('Configuração do Supabase ausente.');
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin,
      queryParams: {
        access_type: 'offline',
        prompt: 'select_account',
      },
    },
  });
  if (error) throw new Error(sanitizeErrorMessage(error.message));
}

export async function sendResetEmailSupabase(email: string): Promise<void> {
  if (!supabase) throw new Error('Configuração do Supabase ausente.');
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: window.location.origin,
  });
  if (error) throw new Error(sanitizeErrorMessage(error.message));
}

export async function updatePasswordSupabase(newPassword: string): Promise<void> {
  if (!supabase) throw new Error('Configuração do Supabase ausente.');
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) throw new Error(sanitizeErrorMessage(error.message));
}

export async function signOutSupabase(): Promise<void> {
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function fetchMarketplaceSnapshot(
  currentUserId: string
): Promise<MarketplaceSnapshot> {
  if (!supabase) {
    return {
      hasOwnProfile: false,
      ownPixKey: '',
      profiles: [],
      negotiations: [],
      orders: [],
      transactions: [],
    };
  }

  const [
    profilesRes,
    privateRes,
    certsRes,
    portfolioRes,
    favsRes,
    reviewsRes,
    negsRes,
    msgsRes,
    ordersRes,
    txsRes,
  ] = await Promise.all([
    supabase
      .from('profiles')
      .select(SAFE_PROFILE_COLUMNS)
      .order('created_at', { ascending: false }),
    supabase
      .from('profile_private_settings')
      .select('pix_key')
      .eq('profile_id', currentUserId)
      .maybeSingle(),
    supabase.from('profile_certificates').select('id, profile_id, code, name, verified'),
    supabase
      .from('portfolio_items')
      .select('id, profile_id, title, category, image_url, location, client_name, verified_on_platform, created_at')
      .order('created_at', { ascending: false }),
    supabase.from('favorites').select('favorite_profile_id').eq('user_id', currentUserId),
    supabase
      .from('reviews')
      .select('id, order_id, author_id, target_id, role_evaluated, rating, comment, criteria, created_at')
      .order('created_at', { ascending: false }),
    supabase
      .from('negotiations')
      .select(SAFE_NEGOTIATION_COLUMNS)
      .order('updated_at', { ascending: false }),
    supabase
      .from('negotiation_messages')
      .select('id, negotiation_id, sender_id, sender_name, body, msg_type, proposal_amount, created_at')
      .order('created_at', { ascending: true }),
    supabase
      .from('service_orders')
      .select(SAFE_ORDER_COLUMNS)
      .order('created_at', { ascending: false }),
    supabase
      .from('wallet_transactions')
      .select('id, os_code, title, subtitle, kind, gross_amount, fee_amount, net_amount, created_at')
      .eq('profile_id', currentUserId)
      .order('created_at', { ascending: false }),
  ]);

  const rawProfiles = profilesRes.data ?? [];
  const ownPixKey = (privateRes.data?.pix_key as string | null) ?? '';
  const rawCerts = certsRes.data ?? [];
  const rawPortfolio = portfolioRes.data ?? [];
  const favSet = new Set((favsRes.data ?? []).map((f) => f.favorite_profile_id as string));
  const rawReviews = reviewsRes.data ?? [];
  const rawNegs = negsRes.data ?? [];
  const rawMsgs = msgsRes.data ?? [];
  const rawOrders = ordersRes.data ?? [];
  const rawTxs = txsRes.data ?? [];

  const nameById = new Map<string, { name: string; kind: AccountKind }>();
  for (const p of rawProfiles) {
    nameById.set(p.id, { name: p.name, kind: p.kind as AccountKind });
  }

  const profiles: ProfessionalProfile[] = rawProfiles.map((p) => {
    const certs: CertificateItem[] = rawCerts
      .filter((c) => c.profile_id === p.id)
      .map((c) => ({
        id: c.id,
        code: c.code,
        name: c.name,
        verified: Boolean(c.verified),
      }));

    const portfolio: PortfolioItem[] = rawPortfolio
      .filter((item) => item.profile_id === p.id)
      .map((item) => ({
        id: item.id,
        title: item.title,
        category: item.category as Specialty,
        imageUrl: item.image_url,
        dateLabel: formatDateShort(item.created_at),
        verifiedOnPlatform: Boolean(item.verified_on_platform),
        clientName: item.client_name ?? undefined,
        location: item.location,
      }));

    const targetReviews: ReviewItem[] = rawReviews
      .filter((r) => r.target_id === p.id)
      .map((r) => {
        const author = nameById.get(r.author_id);
        return {
          id: r.id,
          authorId: r.author_id,
          authorName: author?.name ?? 'Parceiro SLZ',
          authorKind: author?.kind ?? 'autonomo',
          roleEvaluated: r.role_evaluated as 'executor' | 'contratante',
          rating: Number(r.rating),
          dateLabel: formatDateShort(r.created_at),
          serviceSummary: 'Serviço concluído na plataforma',
          comment: r.comment,
          criteria: Array.isArray(r.criteria) ? r.criteria : [],
        };
      });

    const execRevs = targetReviews.filter((r) => r.roleEvaluated === 'executor');
    const contrRevs = targetReviews.filter((r) => r.roleEvaluated === 'contratante');
    const execAvg =
      execRevs.length > 0
        ? execRevs.reduce((acc, r) => acc + r.rating, 0) / execRevs.length
        : 5.0;
    const contrAvg =
      contrRevs.length > 0
        ? contrRevs.reduce((acc, r) => acc + r.rating, 0) / contrRevs.length
        : 5.0;

    const rate = Number(p.per_technician_rate ?? 260);
    const techs = Number(p.available_technicians ?? 1);
    const isEmpresa = p.kind === 'empresa';
    const badges: string[] = [
      ...(isEmpresa ? [`Até ${techs} ${techs === 1 ? 'técnico' : 'técnicos'}`] : []),
      ...certs.map((c) => c.code),
      ...(Array.isArray(p.gear_badges) ? p.gear_badges : []),
    ];

    return {
      id: p.id,
      name: p.name,
      shortName: p.short_name,
      kind: p.kind as AccountKind,
      documentLabel: p.document_verified
        ? isEmpresa
          ? 'CNPJ Verificado'
          : 'MEI / CPF Verificado'
        : isEmpresa
        ? 'Empresa Cadastrada'
        : 'Técnico Cadastrado',
      avatarInitials: p.avatar_initials || 'SL',
      avatarBg: p.avatar_bg || '#0F2942',
      neighborhood: p.neighborhood || 'Renascença',
      city: p.city || 'São Luís - MA',
      distanceKm: 0,
      bio: p.bio || '',
      verified: Boolean(p.document_verified),
      availableToday: Boolean(p.available_today),
      availableDates: Array.isArray(p.available_dates) ? p.available_dates : ['Hoje'],
      availableSlotsLabel: p.available_today
        ? isEmpresa
          ? `${techs} ${techs === 1 ? 'técnico livre hoje' : 'técnicos livres hoje'}`
          : 'Disponível hoje'
        : 'Pausado hoje',
      availableTechnicians: isEmpresa ? techs : undefined,
      perTechnicianRate: isEmpresa ? rate : undefined,
      specialties: (Array.isArray(p.specialties) ? p.specialties : ['CFTV IP']) as Specialty[],
      segments: (Array.isArray(p.segments) ? p.segments : []) as SegmentTag[],
      certificates: certs,
      badges,
      offers: [
        {
          id: `${p.id}-base`,
          label: isEmpresa
            ? 'Por técnico da empresa (08h às 17h)'
            : 'Diária Individual (08h às 17h)',
          teamSize: 1,
          dailyRate: rate,
          includes:
            Array.isArray(p.gear_badges) && p.gear_badges.length > 0
              ? p.gear_badges.join(', ')
              : 'Ferramental completo',
        },
      ],
      executorScore: {
        rating: Number(execAvg.toFixed(1)),
        completedJobs: execRevs.length,
        punctualityPct: 100,
      },
      contractorScore: {
        rating: Number(contrAvg.toFixed(1)),
        hiredJobs: contrRevs.length,
        onTimePaymentPct: 100,
      },
      portfolio,
      partnerHistory: [],
      reviews: targetReviews,
      isFavorite: favSet.has(p.id),
    };
  });

  const negotiations: NegotiationThread[] = rawNegs.map((n) => {
    const msgs: ChatMessage[] = rawMsgs
      .filter((m) => m.negotiation_id === n.id)
      .map((m) => ({
        id: m.id,
        senderId: m.sender_id ?? 'system',
        senderName: m.sender_name,
        text: m.body,
        timestamp: formatTimeShort(m.created_at),
        type: m.msg_type as 'text' | 'proposal' | 'system',
        proposalAmount: m.proposal_amount ? Number(m.proposal_amount) : undefined,
      }));

    return {
      id: n.id,
      osCode: n.os_code,
      projectName: n.project_name ?? undefined,
      contractorId: n.contractor_id,
      executorId: n.executor_id,
      offerLabel: n.offer_label,
      teamSize: Number(n.team_size ?? 1),
      dateLabel: n.date_label,
      timeWindow: n.time_window,
      neighborhood: n.neighborhood,
      fullAddress: '', // Nunca exposto na negociação; liberado apenas na OS após custódia
      specialty: n.specialty as Specialty,
      scope: n.scope,
      materialsNote: n.materials_note,
      currentDailyRate: Number(n.current_daily_rate),
      status: n.status as NegotiationThread['status'],
      messages: msgs,
    };
  });

  const orders: ServiceOrder[] = rawOrders.map((o) => {
    const ordRevs = rawReviews.filter((r) => r.order_id === o.id);
    return {
      id: o.id,
      osCode: o.os_code,
      projectName: o.project_name ?? undefined,
      contractorId: o.contractor_id,
      executorId: o.executor_id,
      offerLabel: o.offer_label,
      teamSize: Number(o.team_size ?? 1),
      dateLabel: o.date_label,
      timeWindow: o.time_window,
      neighborhood: o.neighborhood,
      fullAddress: o.full_address,
      specialty: o.specialty as Specialty,
      scope: o.scope,
      dailyRate: Number(o.daily_rate),
      status: o.status as ServiceOrder['status'],
      checkinTime: o.checkin_at ? formatTimeShort(o.checkin_at) : undefined,
      evidencePhotos: Array.isArray(o.evidence_photos) ? o.evidence_photos : [],
      contractorReviewed: ordRevs.some((r) => r.author_id === o.contractor_id),
      executorReviewed: ordRevs.some((r) => r.author_id === o.executor_id),
      paidWith: o.paid_with as ServiceOrder['paidWith'],
    };
  });

  const transactions: WalletTransaction[] = rawTxs.map((t) => ({
    id: t.id,
    dateLabel: `${formatDateShort(t.created_at)} · ${formatTimeShort(t.created_at)}`,
    title: t.title,
    subtitle: t.subtitle,
    kind: t.kind as WalletTransaction['kind'],
    grossAmount: Number(t.gross_amount),
    feeAmount: Number(t.fee_amount),
    netAmount: Number(t.net_amount),
    osCode: t.os_code ?? undefined,
  }));

  return {
    hasOwnProfile: profiles.some((p) => p.id === currentUserId),
    ownPixKey,
    profiles,
    negotiations,
    orders,
    transactions,
  };
}

export async function updateProfileInSupabase(
  userId: string,
  patch: Record<string, unknown>
): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from('profiles')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', userId);
  if (error) throw new Error(sanitizeErrorMessage(error.message));
}

export async function toggleFavoriteInSupabase(
  userId: string,
  favoriteProfileId: string,
  currentlyFavorite: boolean
): Promise<void> {
  if (!supabase) return;
  if (currentlyFavorite) {
    await supabase
      .from('favorites')
      .delete()
      .eq('user_id', userId)
      .eq('favorite_profile_id', favoriteProfileId);
  } else {
    await supabase.from('favorites').insert({
      user_id: userId,
      favorite_profile_id: favoriteProfileId,
    });
  }
}

export async function createNegotiationInSupabase(params: {
  contractorId: string;
  contractorShortName: string;
  executorId: string;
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
}): Promise<string> {
  if (!supabase) throw new Error('Serviço indisponível.');
  const { data, error } = await supabase
    .from('negotiations')
    .insert({
      contractor_id: params.contractorId,
      executor_id: params.executorId,
      offer_label: params.offerLabel,
      team_size: params.teamSize,
      date_label: params.dateLabel,
      time_window: params.timeWindow,
      neighborhood: params.neighborhood,
      specialty: params.specialty,
      project_name: params.projectName.trim() || null,
      scope: params.scope,
      materials_note: params.materialsNote,
      current_daily_rate: params.dailyRate,
      status: 'aguardando_executor',
    })
    .select('id')
    .single();

  if (error || !data) throw new Error(sanitizeErrorMessage(error?.message));

  if (params.privateAddress.trim()) {
    await supabase.from('negotiation_private_addresses').insert({
      negotiation_id: data.id,
      full_address: params.privateAddress.trim(),
    });
  }

  await supabase.from('negotiation_messages').insert({
    negotiation_id: data.id,
    sender_id: params.contractorId,
    sender_name: params.contractorShortName,
    body: `Proposta enviada: ${params.offerLabel} em ${params.neighborhood} (${params.dateLabel}). Escopo: ${params.scope}`,
    msg_type: 'proposal',
    proposal_amount: params.dailyRate,
  });

  return data.id;
}

export async function sendNegotiationMessageInSupabase(params: {
  negotiationId: string;
  senderId: string;
  senderName: string;
  body: string;
  msgType?: 'text' | 'proposal';
  proposalAmount?: number;
}): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('negotiation_messages').insert({
    negotiation_id: params.negotiationId,
    sender_id: params.senderId,
    sender_name: params.senderName,
    body: params.body,
    msg_type: params.msgType ?? 'text',
    proposal_amount: params.proposalAmount ?? null,
  });
  if (error) throw new Error(sanitizeErrorMessage(error.message));
}

export async function updateNegotiationInSupabase(
  negotiationId: string,
  patch: Record<string, unknown>
): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from('negotiations')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', negotiationId);
  if (error) throw new Error(sanitizeErrorMessage(error.message));
}

export interface PixChargeResponse {
  paymentId: string;
  amount: number;
  pixCopyPaste: string;
  qrCodeImage: string | null;
  expirationDate: string | null;
}

export async function createAsaasPixChargeInSupabase(
  negotiationId: string,
  cpfCnpjOverride?: string
): Promise<PixChargeResponse> {
  if (!supabase) throw new Error('Serviço indisponível.');
  const { data, error } = await supabase.functions.invoke('asaas-create-pix', {
    body: { negotiationId, cpfCnpjOverride: cpfCnpjOverride || undefined },
  });

  if (error) {
    let message = 'Não foi possível gerar o Pix no Asaas.';
    let code = '';
    try {
      const ctx = (error as { context?: Response }).context;
      if (ctx) {
        const errBody = await ctx.json();
        if (errBody?.error) message = errBody.error;
        if (errBody?.code) code = errBody.code;
      }
    } catch {
      // fallback
    }
    const err = new Error(message) as Error & { code?: string };
    err.code = code;
    throw err;
  }

  return data as PixChargeResponse;
}

export async function confirmEscrowInSupabase(
  negotiationId: string,
  paidWith: 'pix' | 'carteira' | 'cartao'
): Promise<string> {
  if (!supabase) throw new Error('Serviço indisponível.');
  const { data, error } = await supabase.rpc('confirm_escrow_payment', {
    p_negotiation_id: negotiationId,
    p_paid_with: paidWith,
  });
  if (error) throw new Error(sanitizeErrorMessage(error.message));
  return data as string;
}

export async function updateOrderInSupabase(
  orderId: string,
  patch: Record<string, unknown>
): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('service_orders').update(patch).eq('id', orderId);
  if (error) throw new Error(sanitizeErrorMessage(error.message));
}

export async function uploadOrderEvidencePhotoInSupabase(params: {
  userId: string;
  order: ServiceOrder;
  file: File;
  addToPortfolio: boolean;
  contractorName?: string;
}): Promise<string> {
  if (!supabase) throw new Error('Serviço indisponível.');

  const path = `${params.userId}/${params.order.id}-${Date.now()}-${sanitizeFileName(
    params.file.name
  )}`;
  const { error: upErr } = await supabase.storage
    .from('portfolio')
    .upload(path, params.file, { upsert: false });
  if (upErr) throw new Error('Erro ao enviar imagem. Use JPG, PNG ou WebP até 5 MB.');

  const { data: urlData } = supabase.storage.from('portfolio').getPublicUrl(path);
  const publicUrl = urlData.publicUrl;

  const updatedPhotos = [...params.order.evidencePhotos, publicUrl];
  await updateOrderInSupabase(params.order.id, { evidence_photos: updatedPhotos });

  if (params.addToPortfolio) {
    await supabase.from('portfolio_items').insert({
      profile_id: params.userId,
      order_id: params.order.id,
      title: `${params.order.specialty} — ${params.order.neighborhood}`,
      category: params.order.specialty,
      image_url: publicUrl,
      location: params.order.neighborhood,
      client_name: params.contractorName ?? null,
    });
  }

  return publicUrl;
}

export async function releaseOrderPaymentInSupabase(orderId: string): Promise<void> {
  if (!supabase) throw new Error('Serviço indisponível.');
  const { error } = await supabase.rpc('release_order_payment', {
    p_order_id: orderId,
  });
  if (error) throw new Error(sanitizeErrorMessage(error.message));
}

export async function requestPixWithdrawalInSupabase(
  _userId: string,
  amount: number,
  pixKey: string
): Promise<void> {
  if (!supabase) throw new Error('Serviço indisponível.');
  const { error } = await supabase.functions.invoke('asaas-withdraw-pix', {
    body: { amount, pixKey: pixKey.trim() },
  });
  if (error) {
    let message = 'Não foi possível solicitar o saque Pix via Asaas.';
    try {
      const ctx = (error as { context?: Response }).context;
      if (ctx) {
        const errBody = await ctx.json();
        if (errBody?.error) message = errBody.error;
      }
    } catch {
      // fallback
    }
    throw new Error(message);
  }
}

export async function submitReviewInSupabase(params: {
  orderId: string;
  authorId: string;
  targetId: string;
  roleEvaluated: 'executor' | 'contratante';
  rating: number;
  comment: string;
  criteria: { label: string; score: number }[];
}): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('reviews').insert({
    order_id: params.orderId,
    author_id: params.authorId,
    target_id: params.targetId,
    role_evaluated: params.roleEvaluated,
    rating: params.rating,
    comment: params.comment,
    criteria: params.criteria,
  });
  if (error) throw new Error(sanitizeErrorMessage(error.message));
}
