import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AgendaScreen } from './components/AgendaScreen';
import { AuthFlowScreen, AuthMode } from './components/AuthFlowScreen';
import { BottomNav } from './components/BottomNav';
import { CreateProposalSheet } from './components/CreateProposalSheet';
import { DesktopSidebar } from './components/DesktopSidebar';
import { ExploreScreen } from './components/ExploreScreen';
import { MyProfileScreen } from './components/MyProfileScreen';
import { NegotiationRoomScreen } from './components/NegotiationRoomScreen';
import { NegotiationsScreen } from './components/NegotiationsScreen';
import { OrderDetailScreen } from './components/OrderDetailScreen';
import { ProfileDetailScreen } from './components/ProfileDetailScreen';
import { SplashScreen } from './components/SplashScreen';
import { WalletScreen } from './components/WalletScreen';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import {
  completeOAuthProfileInSupabase,
  confirmEscrowInSupabase,
  createAsaasPixChargeInSupabase,
  createNegotiationInSupabase,
  fetchMarketplaceSnapshot,
  RegisterPayload,
  releaseOrderPaymentInSupabase,
  requestPixWithdrawalInSupabase,
  sendNegotiationMessageInSupabase,
  sendResetEmailSupabase,
  signInWithGoogleSupabase,
  signInWithSupabase,
  signOutSupabase,
  signUpWithSupabase,
  submitReviewInSupabase,
  toggleFavoriteInSupabase,
  updateNegotiationInSupabase,
  updateOrderInSupabase,
  updatePasswordSupabase,
  updateProfileInSupabase,
  uploadOrderEvidencePhotoInSupabase,
} from './services/slzService';
import {
  MainTab,
  NegotiationThread,
  ProfessionalProfile,
  ServiceOfferOption,
  ServiceOrder,
  Specialty,
  WalletTransaction,
} from './types';
import { formatBRL } from './utils/finance';

type ActiveView =
  | { kind: 'splash' }
  | { kind: 'auth'; mode: AuthMode }
  | { kind: 'tab'; tab: MainTab }
  | { kind: 'profile'; profileId: string; returnTab: MainTab }
  | { kind: 'proposal'; targetId: string; offer: ServiceOfferOption }
  | { kind: 'negotiation'; threadId: string }
  | { kind: 'order'; orderId: string };

interface SessionUserInfo {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string | null;
}

export function App() {
  const [sessionUser, setSessionUser] = useState<SessionUserInfo | null>(null);
  const [authResolved, setAuthResolved] = useState(false);
  const [splashDone, setSplashDone] = useState(false);

  const [profiles, setProfiles] = useState<ProfessionalProfile[]>([]);
  const [ownPixKey, setOwnPixKey] = useState('');
  const [negotiations, setNegotiations] = useState<NegotiationThread[]>([]);
  const [orders, setOrders] = useState<ServiceOrder[]>([]);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [hasOwnProfile, setHasOwnProfile] = useState<boolean | null>(null);

  const [view, setView] = useState<ActiveView>({ kind: 'splash' });
  const [toast, setToast] = useState<string | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const scrollToTop = useCallback(() => {
    scrollContainerRef.current?.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    scrollToTop();
  }, [view, scrollToTop]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 2800);
  }, []);

  const refreshLiveData = useCallback(async (uid: string) => {
    const snap = await fetchMarketplaceSnapshot(uid);
    setProfiles(snap.profiles);
    setOwnPixKey(snap.ownPixKey);
    setNegotiations(snap.negotiations);
    setOrders(snap.orders);
    setTransactions(snap.transactions);
    setHasOwnProfile(snap.hasOwnProfile);
    return snap;
  }, []);

  // Bootstrap real Supabase Auth session + listen to OAuth / Recovery events
  useEffect(() => {
    if (!supabase) {
      setAuthResolved(true);
      return;
    }

    const extractUserInfo = (user: {
      id: string;
      email?: string;
      user_metadata?: Record<string, unknown>;
    }): SessionUserInfo => ({
      id: user.id,
      email: user.email ?? '',
      name:
        (user.user_metadata?.full_name as string) ||
        (user.user_metadata?.name as string) ||
        '',
      avatarUrl: (user.user_metadata?.avatar_url as string) || null,
    });

    supabase.auth.getSession().then(async ({ data }) => {
      if (data.session?.user) {
        const info = extractUserInfo(data.session.user);
        setSessionUser(info);
        await refreshLiveData(info.id);
      } else {
        setSessionUser(null);
        setHasOwnProfile(null);
      }
      setAuthResolved(true);
    });

    const { data: sub } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setView({ kind: 'auth', mode: 'reset' });
        setAuthResolved(true);
        return;
      }
      if (session?.user) {
        const info = extractUserInfo(session.user);
        setSessionUser(info);
        const snap = await refreshLiveData(info.id);
        setAuthResolved(true);
        setView((prev) => {
          if (prev.kind === 'auth' && prev.mode === 'reset') return prev;
          if (!snap.hasOwnProfile) return { kind: 'auth', mode: 'oauth-complete' };
          if (prev.kind === 'auth' || prev.kind === 'splash') {
            return { kind: 'tab', tab: 'explorar' };
          }
          return prev;
        });
      } else if (event === 'SIGNED_OUT') {
        setSessionUser(null);
        setProfiles([]);
        setNegotiations([]);
        setOrders([]);
        setTransactions([]);
        setHasOwnProfile(null);
        setView({ kind: 'auth', mode: 'login' });
      }
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, [refreshLiveData]);

  // Move past splash once both splash animation and auth check finish
  useEffect(() => {
    if (!splashDone || !authResolved || view.kind !== 'splash') return;
    if (!sessionUser) {
      setView({ kind: 'auth', mode: 'login' });
    } else if (hasOwnProfile === false) {
      setView({ kind: 'auth', mode: 'oauth-complete' });
    } else {
      setView({ kind: 'tab', tab: 'explorar' });
    }
  }, [splashDone, authResolved, sessionUser, hasOwnProfile, view.kind]);

  // Realtime updates for authenticated user
  useEffect(() => {
    if (!sessionUser || !supabase) return;
    const channel = supabase
      .channel(`slz-realtime-${sessionUser.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'negotiations' }, () => {
        refreshLiveData(sessionUser.id);
      })
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'negotiation_messages' },
        () => {
          refreshLiveData(sessionUser.id);
        }
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'service_orders' }, () => {
        refreshLiveData(sessionUser.id);
      })
      .subscribe();

    return () => {
      supabase?.removeChannel(channel);
    };
  }, [sessionUser, refreshLiveData]);

  const currentUserId = sessionUser?.id ?? '';
  const currentUser = profiles.find((p) => p.id === currentUserId) ?? null;

  const availableBalance = useMemo(() => {
    return transactions
      .filter((t) => t.kind === 'entrada' || t.kind === 'saida' || t.kind === 'saque')
      .reduce((acc, t) => acc + t.netAmount, 0);
  }, [transactions]);

  const pendingNegotiationsCount = useMemo(() => {
    if (!currentUserId) return 0;
    return negotiations.filter((t) => {
      if (t.contractorId === currentUserId) {
        return t.status === 'aguardando_contratante' || t.status === 'aceito_aguardando_pagto';
      }
      if (t.executorId === currentUserId) {
        return t.status === 'aguardando_executor';
      }
      return false;
    }).length;
  }, [negotiations, currentUserId]);

  const activeOrdersCount = useMemo(() => {
    if (!currentUserId) return 0;
    return orders.filter(
      (o) =>
        (o.contractorId === currentUserId || o.executorId === currentUserId) &&
        o.status !== 'concluido'
    ).length;
  }, [orders, currentUserId]);

  const handleLoginReal = async (email: string, password: string) => {
    const uid = await signInWithSupabase(email, password);
    const snap = await refreshLiveData(uid);
    if (!snap.hasOwnProfile) {
      setView({ kind: 'auth', mode: 'oauth-complete' });
    } else {
      setView({ kind: 'tab', tab: 'explorar' });
      showToast('Sessão iniciada com sucesso.');
    }
  };

  const handleRegisterReal = async (payload: RegisterPayload) => {
    const result = await signUpWithSupabase(payload);
    if (!result.needsEmailConfirmation) {
      await refreshLiveData(result.userId);
      setView({ kind: 'tab', tab: 'perfil' });
      showToast('Cadastro concluído com sucesso!');
    }
    return { needsEmailConfirmation: result.needsEmailConfirmation };
  };

  const handleCompleteOAuthProfile = async (payload: RegisterPayload) => {
    if (!sessionUser) throw new Error('Sessão expirada. Entre novamente.');
    await completeOAuthProfileInSupabase(sessionUser.id, payload, sessionUser.avatarUrl);
    await refreshLiveData(sessionUser.id);
    setView({ kind: 'tab', tab: 'perfil' });
    showToast('Perfil profissional salvo!');
  };

  const handleSignOut = async () => {
    await signOutSupabase();
    setView({ kind: 'auth', mode: 'login' });
    showToast('Você saiu da sua conta.');
  };

  const handleToggleFavorite = async (profileId: string) => {
    if (!currentUserId) return;
    const target = profiles.find((p) => p.id === profileId);
    const wasFav = Boolean(target?.isFavorite);
    setProfiles((prev) =>
      prev.map((p) => (p.id === profileId ? { ...p, isFavorite: !p.isFavorite } : p))
    );
    try {
      await toggleFavoriteInSupabase(currentUserId, profileId, wasFav);
    } catch {
      await refreshLiveData(currentUserId);
    }
  };

  const handleCreateProposal = async (payload: {
    targetId: string;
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
  }) => {
    if (!currentUser) return;
    try {
      const negId = await createNegotiationInSupabase({
        ...payload,
        contractorId: currentUser.id,
        contractorShortName: currentUser.shortName,
        executorId: payload.targetId,
      });
      await refreshLiveData(currentUser.id);
      setView({ kind: 'negotiation', threadId: negId });
      showToast('Proposta enviada!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao enviar proposta.');
    }
  };

  const handleSendMessage = async (threadId: string, text: string) => {
    if (!currentUser) return;
    try {
      await sendNegotiationMessageInSupabase({
        negotiationId: threadId,
        senderId: currentUser.id,
        senderName: currentUser.shortName,
        body: text,
      });
      await refreshLiveData(currentUser.id);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao enviar mensagem.');
    }
  };

  const handleSendCounterProposal = async (threadId: string, newAmount: number, note: string) => {
    if (!currentUser) return;
    const thread = negotiations.find((t) => t.id === threadId);
    const nextStatus =
      thread?.contractorId === currentUser.id
        ? 'aguardando_executor'
        : 'aguardando_contratante';

    try {
      await updateNegotiationInSupabase(threadId, {
        current_daily_rate: newAmount,
        status: nextStatus,
      });
      await sendNegotiationMessageInSupabase({
        negotiationId: threadId,
        senderId: currentUser.id,
        senderName: currentUser.shortName,
        body: note,
        msgType: 'proposal',
        proposalAmount: newAmount,
      });
      await refreshLiveData(currentUser.id);
      showToast(`Contraproposta de ${formatBRL(newAmount)} enviada!`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao enviar contraproposta.');
    }
  };

  const handleAcceptProposal = async (threadId: string) => {
    if (!currentUser) return;
    try {
      await updateNegotiationInSupabase(threadId, { status: 'aceito_aguardando_pagto' });
      await refreshLiveData(currentUser.id);
      showToast('Proposta aceita! Aguardando pagamento em custódia.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao aceitar proposta.');
    }
  };

  const handleRejectProposal = async (threadId: string) => {
    if (!currentUser) return;
    try {
      await updateNegotiationInSupabase(threadId, { status: 'recusado' });
      await refreshLiveData(currentUser.id);
      showToast('Proposta recusada.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao recusar proposta.');
    }
  };

  const handlePayWithWallet = async (threadId: string) => {
    if (!currentUser) return;
    await confirmEscrowInSupabase(threadId, 'carteira');
    await refreshLiveData(currentUser.id);
    showToast('Pagamento com saldo confirmado! OS criada na Agenda.');
  };

  const handleCreatePixCharge = async (threadId: string, cpfCnpj?: string) => {
    return createAsaasPixChargeInSupabase(threadId, cpfCnpj);
  };

  const handleCheckIn = async (orderId: string) => {
    if (!currentUser) return;
    try {
      await updateOrderInSupabase(orderId, {
        status: 'checkin_feito',
        checkin_at: new Date().toISOString(),
      });
      await refreshLiveData(currentUser.id);
      showToast('Check-in registrado!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao registrar check-in.');
    }
  };

  const handleUploadPhotoFile = async (
    orderId: string,
    file: File,
    addToPortfolio: boolean
  ) => {
    if (!currentUser) return;
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;
    const contractor = profiles.find((p) => p.id === order.contractorId);
    await uploadOrderEvidencePhotoInSupabase({
      userId: currentUser.id,
      order,
      file,
      addToPortfolio,
      contractorName: contractor?.name,
    });
    await refreshLiveData(currentUser.id);
    showToast(
      addToPortfolio
        ? 'Foto enviada e publicada no Portfólio Verificado!'
        : 'Foto de evidência enviada!'
    );
  };

  const handleRequestRelease = async (orderId: string) => {
    if (!currentUser) return;
    try {
      await updateOrderInSupabase(orderId, { status: 'fotos_enviadas' });
      await refreshLiveData(currentUser.id);
      showToast('Serviço finalizado! Contratante notificado.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao atualizar OS.');
    }
  };

  const handleConfirmAndRelease = async (orderId: string) => {
    if (!currentUser) return;
    try {
      await releaseOrderPaymentInSupabase(orderId);
      await refreshLiveData(currentUser.id);
      showToast('Pagamento liberado para a carteira do executor!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao liberar pagamento.');
    }
  };

  const handleOpenDispute = async (orderId: string, reason: string) => {
    if (!currentUser) return;
    try {
      await updateOrderInSupabase(orderId, {
        status: 'em_mediacao',
        dispute_reason: reason,
      });
      await refreshLiveData(currentUser.id);
      showToast('Mediação aberta. Custódia protegida.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao abrir mediação.');
    }
  };

  const handleSubmitReview = async (
    orderId: string,
    rating: number,
    comment: string,
    criteria: { label: string; score: number }[]
  ) => {
    if (!currentUser) return;
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;
    const iAmContractor = order.contractorId === currentUser.id;
    const targetId = iAmContractor ? order.executorId : order.contractorId;
    try {
      await submitReviewInSupabase({
        orderId,
        authorId: currentUser.id,
        targetId,
        roleEvaluated: iAmContractor ? 'executor' : 'contratante',
        rating,
        comment,
        criteria,
      });
      await refreshLiveData(currentUser.id);
      showToast('Avaliação cega registrada!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao enviar avaliação.');
    }
  };

  const handleWithdrawPix = async (amount: number, pixKey: string) => {
    if (!currentUser) return;
    await requestPixWithdrawalInSupabase(currentUser.id, amount, pixKey);
    await refreshLiveData(currentUser.id);
  };

  const renderScreen = () => {
    if (!isSupabaseConfigured) {
      return (
        <div className="flex min-h-full flex-col items-center justify-center p-6 text-center">
          <p className="font-display text-base font-extrabold text-[#0F2942]">
            Configuração de ambiente pendente
          </p>
          <p className="mt-2 text-xs text-slate-600">
            Defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY para iniciar o aplicativo.
          </p>
        </div>
      );
    }

    if (view.kind === 'splash') {
      return <SplashScreen onComplete={() => setSplashDone(true)} />;
    }

    if (view.kind === 'auth') {
      return (
        <AuthFlowScreen
          key={`${view.mode}-${sessionUser?.id ?? 'anon'}`}
          initialMode={view.mode}
          oauthUser={sessionUser}
          onLoginReal={handleLoginReal}
          onLoginGoogle={signInWithGoogleSupabase}
          onRegisterReal={handleRegisterReal}
          onCompleteOAuthProfile={handleCompleteOAuthProfile}
          onSendResetReal={sendResetEmailSupabase}
          onUpdatePasswordReal={updatePasswordSupabase}
          onSignOutOAuth={handleSignOut}
          onStepOrModeChange={scrollToTop}
        />
      );
    }

    if (!currentUser) {
      return (
        <div className="flex min-h-full items-center justify-center p-6 text-xs font-semibold text-slate-500">
          Carregando seu perfil...
        </div>
      );
    }

    if (view.kind === 'profile') {
      const target = profiles.find((p) => p.id === view.profileId);
      if (!target) return null;
      return (
        <ProfileDetailScreen
          profile={target}
          isOwnProfile={target.id === currentUser.id}
          onBack={() => setView({ kind: 'tab', tab: view.returnTab })}
          onToggleFavorite={handleToggleFavorite}
          onOpenProposal={(prof, offer) =>
            setView({ kind: 'proposal', targetId: prof.id, offer })
          }
          onSelectPartnerProfile={(pid) =>
            setView({ kind: 'profile', profileId: pid, returnTab: view.returnTab })
          }
        />
      );
    }

    if (view.kind === 'proposal') {
      const target = profiles.find((p) => p.id === view.targetId);
      if (!target) return null;
      return (
        <CreateProposalSheet
          target={target}
          initialOffer={view.offer}
          onCancel={() =>
            setView({ kind: 'profile', profileId: target.id, returnTab: 'explorar' })
          }
          onSubmit={handleCreateProposal}
        />
      );
    }

    if (view.kind === 'negotiation') {
      const thread = negotiations.find((t) => t.id === view.threadId);
      if (!thread) return null;
      const counterpartId =
        thread.contractorId === currentUser.id ? thread.executorId : thread.contractorId;
      const counterpart = profiles.find((p) => p.id === counterpartId);
      if (!counterpart) return null;

      return (
        <NegotiationRoomScreen
          thread={thread}
          counterpart={counterpart}
          currentUserId={currentUser.id}
          walletBalance={availableBalance}
          onBack={() => setView({ kind: 'tab', tab: 'negociacoes' })}
          onOpenProfile={(pid) =>
            setView({ kind: 'profile', profileId: pid, returnTab: 'negociacoes' })
          }
          onSendMessage={handleSendMessage}
          onSendCounterProposal={handleSendCounterProposal}
          onAcceptProposal={handleAcceptProposal}
          onRejectProposal={handleRejectProposal}
          onCreatePixCharge={handleCreatePixCharge}
          onPayWithWallet={handlePayWithWallet}
          onGoToOrder={(osCode) => {
            const ord = orders.find((o) => o.osCode === osCode);
            if (ord) setView({ kind: 'order', orderId: ord.id });
            else setView({ kind: 'tab', tab: 'agenda' });
          }}
        />
      );
    }

    if (view.kind === 'order') {
      const order = orders.find((o) => o.id === view.orderId);
      if (!order) return null;
      const contractor = profiles.find((p) => p.id === order.contractorId);
      const executor = profiles.find((p) => p.id === order.executorId);
      if (!contractor || !executor) return null;

      return (
        <OrderDetailScreen
          order={order}
          contractor={contractor}
          executor={executor}
          currentUserId={currentUser.id}
          onBack={() => setView({ kind: 'tab', tab: 'agenda' })}
          onCheckIn={handleCheckIn}
          onUploadPhotoFile={handleUploadPhotoFile}
          onRequestRelease={handleRequestRelease}
          onConfirmAndRelease={handleConfirmAndRelease}
          onOpenDispute={handleOpenDispute}
          onSubmitReview={handleSubmitReview}
        />
      );
    }

    switch (view.tab) {
      case 'explorar':
        return (
          <ExploreScreen
            profiles={profiles}
            currentUserId={currentUser.id}
            onSelectProfile={(pid) =>
              setView({ kind: 'profile', profileId: pid, returnTab: 'explorar' })
            }
          />
        );

      case 'agenda':
        return (
          <AgendaScreen
            currentUser={currentUser}
            profiles={profiles}
            orders={orders}
            onToggleAvailabilityToday={async () => {
              const nextAvailable = !currentUser.availableToday;
              setProfiles((prev) =>
                prev.map((p) =>
                  p.id === currentUser.id
                    ? {
                        ...p,
                        availableToday: nextAvailable,
                        availableSlotsLabel: nextAvailable
                          ? p.kind === 'empresa'
                            ? `${p.availableTechnicians ?? 1} ${
                                (p.availableTechnicians ?? 1) === 1
                                  ? 'técnico livre hoje'
                                  : 'técnicos livres hoje'
                              }`
                            : 'Disponível hoje'
                          : 'Pausado hoje',
                      }
                    : p
                )
              );
              try {
                await updateProfileInSupabase(currentUser.id, {
                  available_today: nextAvailable,
                });
                showToast(
                  nextAvailable
                    ? 'Você agora aparece disponível hoje nas buscas!'
                    : 'Disponibilidade de hoje pausada.'
                );
              } catch {
                await refreshLiveData(currentUser.id);
              }
            }}
            onToggleAvailableDate={async (dateLabel) => {
              const exists = currentUser.availableDates.includes(dateLabel);
              const nextDates = exists
                ? currentUser.availableDates.filter((d) => d !== dateLabel)
                : [...currentUser.availableDates, dateLabel];
              setProfiles((prev) =>
                prev.map((p) =>
                  p.id === currentUser.id ? { ...p, availableDates: nextDates } : p
                )
              );
              try {
                await updateProfileInSupabase(currentUser.id, { available_dates: nextDates });
              } catch {
                await refreshLiveData(currentUser.id);
              }
            }}
            onUpdateCompanyAvailability={async (availableTechnicians, perTechnicianRate) => {
              setProfiles((prev) =>
                prev.map((p) =>
                  p.id === currentUser.id
                    ? {
                        ...p,
                        availableTechnicians,
                        perTechnicianRate,
                        availableSlotsLabel: `${availableTechnicians} ${
                          availableTechnicians === 1
                            ? 'técnico livre hoje'
                            : 'técnicos livres hoje'
                        }`,
                        badges: p.badges.map((b) =>
                          b.startsWith('Até ') ? `Até ${availableTechnicians} técnicos` : b
                        ),
                        offers: p.offers.map((o, i) =>
                          i === 0 ? { ...o, dailyRate: perTechnicianRate } : o
                        ),
                      }
                    : p
                )
              );
              try {
                await updateProfileInSupabase(currentUser.id, {
                  available_technicians: availableTechnicians,
                  per_technician_rate: perTechnicianRate,
                });
              } catch {
                await refreshLiveData(currentUser.id);
              }
            }}
            onOpenOrder={(orderId) => setView({ kind: 'order', orderId })}
            onGoExplore={() => setView({ kind: 'tab', tab: 'explorar' })}
          />
        );

      case 'negociacoes':
        return (
          <NegotiationsScreen
            threads={negotiations}
            profiles={profiles}
            currentUserId={currentUser.id}
            onOpenThread={(threadId) => setView({ kind: 'negotiation', threadId })}
          />
        );

      case 'carteira':
        return (
          <WalletScreen
            availableBalance={availableBalance}
            savedPixKey={ownPixKey}
            transactions={transactions}
            onWithdrawPix={handleWithdrawPix}
            onGoHire={() => setView({ kind: 'tab', tab: 'explorar' })}
          />
        );

      case 'perfil':
        return (
          <MyProfileScreen
            currentUser={currentUser}
            favorites={profiles.filter((p) => p.isFavorite && p.id !== currentUser.id)}
            onPreviewPublicProfile={() =>
              setView({ kind: 'profile', profileId: currentUser.id, returnTab: 'perfil' })
            }
            onUpdateBaseRate={async (newRate, availableTechs) => {
              setProfiles((prev) =>
                prev.map((p) =>
                  p.id === currentUser.id
                    ? {
                        ...p,
                        availableTechnicians:
                          availableTechs !== undefined ? availableTechs : p.availableTechnicians,
                        perTechnicianRate:
                          p.kind === 'empresa' ? newRate : p.perTechnicianRate,
                        availableSlotsLabel:
                          p.kind === 'empresa' && availableTechs !== undefined && p.availableToday
                            ? `${availableTechs} ${
                                availableTechs === 1
                                  ? 'técnico livre hoje'
                                  : 'técnicos livres hoje'
                              }`
                            : p.availableSlotsLabel,
                        offers: p.offers.map((o, i) =>
                          i === 0 ? { ...o, dailyRate: newRate } : o
                        ),
                      }
                    : p
                )
              );
              try {
                await updateProfileInSupabase(currentUser.id, {
                  per_technician_rate: newRate,
                  ...(availableTechs !== undefined
                    ? { available_technicians: availableTechs }
                    : {}),
                });
                showToast(
                  availableTechs !== undefined
                    ? `Equipe atualizada: ${availableTechs} téc. · ${formatBRL(newRate)} / técnico`
                    : `Diária base atualizada para ${formatBRL(newRate)}`
                );
              } catch {
                await refreshLiveData(currentUser.id);
              }
            }}
            onOpenFavoriteProfile={(pid) =>
              setView({ kind: 'profile', profileId: pid, returnTab: 'perfil' })
            }
            onSignOut={handleSignOut}
          />
        );
    }
  };

  const showBottomNav = view.kind === 'tab' && Boolean(currentUser);
  const showDesktopSidebar =
    Boolean(currentUser) && view.kind !== 'splash' && view.kind !== 'auth';

  const activeNavTab: MainTab =
    view.kind === 'tab'
      ? view.tab
      : view.kind === 'profile'
      ? view.returnTab
      : view.kind === 'proposal'
      ? 'explorar'
      : view.kind === 'negotiation'
      ? 'negociacoes'
      : view.kind === 'order'
      ? 'agenda'
      : 'explorar';

  const isNavyTopView =
    view.kind === 'splash' ||
    view.kind === 'auth' ||
    (view.kind === 'tab' && (view.tab === 'explorar' || view.tab === 'carteira'));

  useEffect(() => {
    const bg = isNavyTopView ? '#0F2942' : '#FFFFFF';
    document.documentElement.style.backgroundColor = bg;
    document.body.style.backgroundColor = bg;
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', bg);
    }
  }, [isNavyTopView]);

  return (
    <div
      style={{ height: 'var(--app-height, 100%)' }}
      className={`fixed top-0 right-0 left-0 flex w-full overflow-hidden ${
        view.kind === 'splash' ? 'bg-[#0F2942]' : 'bg-[#F4F6F8]'
      }`}
    >
      {showDesktopSidebar && currentUser && (
        <DesktopSidebar
          activeTab={activeNavTab}
          onChange={(tab) => setView({ kind: 'tab', tab })}
          currentUser={currentUser}
          pendingNegotiations={pendingNegotiationsCount}
          activeOrders={activeOrdersCount}
          onSignOut={handleSignOut}
        />
      )}

      <main
        className={`relative flex h-full min-w-0 flex-1 flex-col overflow-hidden ${
          view.kind === 'splash' ? 'bg-[#0F2942]' : 'bg-[#F4F6F8]'
        }`}
      >
        {view.kind === 'splash' ? (
          <div className="h-full w-full overflow-hidden">{renderScreen()}</div>
        ) : (
          <div
            ref={scrollContainerRef}
            className="flex flex-1 min-h-0 flex-col overflow-y-auto overscroll-y-contain"
          >
            {renderScreen()}
          </div>
        )}

        {showBottomNav && (
          <BottomNav
            activeTab={view.tab}
            onChange={(tab) => setView({ kind: 'tab', tab })}
            pendingNegotiations={pendingNegotiationsCount}
            activeOrders={activeOrdersCount}
          />
        )}

        {toast && (
          <div className="pointer-events-none fixed right-4 bottom-24 left-4 z-50 flex justify-center lg:bottom-6 lg:left-auto lg:right-6">
            <div className="rounded-xl bg-[#0F2942] px-4 py-2.5 text-center text-xs font-semibold text-white shadow-lg border border-white/10">
              {toast}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
