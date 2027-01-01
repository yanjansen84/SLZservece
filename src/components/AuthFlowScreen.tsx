import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  FileCheck2,
  KeyRound,
  Lock,
  Mail,
  Plus,
  ShieldCheck,
  Upload,
  Wrench,
} from 'lucide-react';
import {
  ALL_SEGMENTS,
  ALL_SPECIALTIES,
  COMMON_CERTIFICATES,
  COMMON_GEAR,
} from '../data/catalog';
import { RegisterPayload } from '../services/slzService';
import { AccountKind, CertificateItem, SegmentTag, Specialty } from '../types';
import { formatBRL } from '../utils/finance';

export type AuthMode = 'login' | 'forgot' | 'reset' | 'register' | 'oauth-complete';

interface OAuthUserSeed {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string | null;
}

interface AuthFlowScreenProps {
  initialMode?: AuthMode;
  oauthUser?: OAuthUserSeed | null;
  onLoginReal: (email: string, password: string) => Promise<void>;
  onLoginGoogle: () => Promise<void>;
  onRegisterReal: (payload: RegisterPayload) => Promise<{ needsEmailConfirmation: boolean }>;
  onCompleteOAuthProfile: (payload: RegisterPayload) => Promise<void>;
  onSendResetReal: (email: string) => Promise<void>;
  onUpdatePasswordReal: (newPassword: string) => Promise<void>;
  onSignOutOAuth?: () => Promise<void>;
  onStepOrModeChange?: () => void;
}

function GoogleIcon() {
  return (
    <svg className="h-4.5 w-4.5" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.29A7.22 7.22 0 0 1 4.9 12c0-.8.14-1.57.38-2.29V6.61H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1c.95-2.84 3.6-4.95 6.72-4.95Z"
      />
    </svg>
  );
}

function DesktopBrandPanel({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) {
  return (
    <div className="hidden lg:flex lg:col-span-5 lg:flex-col lg:justify-between bg-[#0F2942] p-10 xl:p-12 text-white">
      <div>
        <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-orange-300">
          <ShieldCheck className="h-4 w-4" />
          SLZ Service · Segurança Eletrônica
        </div>

        <h1 className="mt-8 font-display text-3xl xl:text-4xl font-extrabold leading-tight tracking-tight">
          {title}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-300 max-w-md">{subtitle}</p>

        <div className="mt-10 space-y-4">
          {[
            {
              title: 'Técnicos autônomos e equipes completas',
              desc: 'Contrate 1 técnico, dupla, trio ou a equipe inteira disponível no dia.',
            },
            {
              title: 'Negociação e pagamento em custódia (5% / 5%)',
              desc: 'Valor protegido até a conclusão da OS com repasse direto para a carteira.',
            },
            {
              title: 'Reputação dupla e portfólio verificado',
              desc: 'Veja fotos reais de instalações e avaliações como executor e como contratante.',
            },
          ].map((item) => (
            <div
              key={item.title}
              className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-3.5"
            >
              <CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-emerald-400" />
              <div>
                <p className="text-xs font-bold text-white">{item.title}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-300">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <p className="text-xs text-slate-400">
        CFTV IP · Controle de Acesso · Redes · Cercas Elétricas · Portaria Remota
      </p>
    </div>
  );
}

export function AuthFlowScreen({
  initialMode = 'login',
  oauthUser = null,
  onLoginReal,
  onLoginGoogle,
  onRegisterReal,
  onCompleteOAuthProfile,
  onSendResetReal,
  onUpdatePasswordReal,
  onSignOutOAuth,
  onStepOrModeChange,
}: AuthFlowScreenProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [regError, setRegError] = useState('');
  const [emailConfirmNotice, setEmailConfirmNotice] = useState<string | null>(null);

  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Forgot password state
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [resetEmailSent, setResetEmailSent] = useState(false);
  const [forgotError, setForgotError] = useState('');

  // Reset password state
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPass, setShowNewPass] = useState(false);
  const [resetDone, setResetDone] = useState(false);
  const [resetError, setResetError] = useState('');

  // Register / OAuth Completion 3-step state
  const isOAuthCompletion = mode === 'oauth-complete';
  const [regStep, setRegStep] = useState<1 | 2 | 3>(1);
  const [accountKind, setAccountKind] = useState<AccountKind>('autonomo');
  const [fullName, setFullName] = useState(oauthUser?.name ?? '');
  const [documentNumber, setDocumentNumber] = useState('');
  const [email, setEmail] = useState(oauthUser?.email ?? '');
  const [whatsapp, setWhatsapp] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [dailyRate, setDailyRate] = useState<number>(250);
  const [teamCount, setTeamCount] = useState<number>(2);

  // Step 2: Areas, Segments & Gear
  const [selectedSpecialties, setSelectedSpecialties] = useState<Specialty[]>([
    'CFTV IP',
  ]);
  const [selectedSegments, setSelectedSegments] = useState<SegmentTag[]>([
    'Corporativo',
  ]);
  const [selectedGear, setSelectedGear] = useState<string[]>([]);

  // Step 3: Certificates & KYC (real file uploads)
  const [selectedCerts, setSelectedCerts] = useState<(CertificateItem & { file?: File })[]>([]);
  const [customCertCode, setCustomCertCode] = useState('');
  const [kycFile, setKycFile] = useState<File | null>(null);

  useEffect(() => {
    onStepOrModeChange?.();
  }, [mode, regStep, resetEmailSent, resetDone, onStepOrModeChange]);

  const toggleSpecialty = (spec: Specialty) => {
    setSelectedSpecialties((prev) =>
      prev.includes(spec) ? prev.filter((s) => s !== spec) : [...prev, spec]
    );
  };

  const toggleSegment = (seg: SegmentTag) => {
    setSelectedSegments((prev) =>
      prev.includes(seg) ? prev.filter((s) => s !== seg) : [...prev, seg]
    );
  };

  const toggleGear = (gear: string) => {
    setSelectedGear((prev) =>
      prev.includes(gear) ? prev.filter((g) => g !== gear) : [...prev, gear]
    );
  };

  const toggleCertificate = (cert: { id: string; code: string; name: string }) => {
    setSelectedCerts((prev) => {
      const exists = prev.some((c) => c.id === cert.id);
      if (exists) return prev.filter((c) => c.id !== cert.id);
      return [...prev, { ...cert, verified: false }];
    });
  };

  const handleCertFileChange = (certId: string, file: File | null) => {
    if (!file) return;
    setSelectedCerts((prev) =>
      prev.map((c) =>
        c.id === certId ? { ...c, file, fileName: file.name } : c
      )
    );
  };

  const addCustomCertificate = () => {
    const trimmed = customCertCode.trim();
    if (!trimmed) return;
    const id = `custom-${Date.now()}`;
    setSelectedCerts((prev) => [
      ...prev,
      {
        id,
        code: trimmed,
        name: 'Certificação Técnica Adicional',
        verified: false,
      },
    ]);
    setCustomCertCode('');
  };

  const handleGoogleAuth = async () => {
    setLoginError('');
    setRegError('');
    try {
      setGoogleLoading(true);
      await onLoginGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao conectar com Google.';
      if (mode === 'register') setRegError(msg);
      else setLoginError(msg);
      setGoogleLoading(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginEmail.trim() || !loginPassword.trim()) {
      setLoginError('Informe seu e-mail e sua senha para entrar.');
      return;
    }
    setLoginError('');
    try {
      setSubmitting(true);
      await onLoginReal(loginEmail.trim(), loginPassword);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Não foi possível entrar.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendResetEmail = async () => {
    if (!recoveryEmail.trim() || !recoveryEmail.includes('@')) {
      setForgotError('Informe um e-mail válido cadastrado na plataforma.');
      return;
    }
    setForgotError('');
    try {
      setSubmitting(true);
      await onSendResetReal(recoveryEmail.trim());
      setResetEmailSent(true);
    } catch (err) {
      setForgotError(err instanceof Error ? err.message : 'Não foi possível enviar o link.');
    } finally {
      setSubmitting(false);
    }
  };

  // Password rules for Reset Password screen
  const hasMinLen = newPassword.length >= 8;
  const hasUpper = /[A-Z]/.test(newPassword);
  const hasNumber = /\d/.test(newPassword);
  const passwordsMatch = newPassword.length > 0 && newPassword === confirmPassword;
  const canSaveNewPassword = hasMinLen && hasUpper && hasNumber && passwordsMatch;

  const handleSaveNewPassword = async () => {
    if (!canSaveNewPassword) return;
    setResetError('');
    try {
      setSubmitting(true);
      await onUpdatePasswordReal(newPassword);
      setResetDone(true);
    } catch (err) {
      setResetError(
        err instanceof Error
          ? err.message
          : 'Abra o link de recuperação enviado para seu e-mail para redefinir sua senha.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdvanceStep1 = () => {
    setRegError('');
    if (!fullName.trim()) {
      setRegError(
        accountKind === 'empresa'
          ? 'Informe o nome fantasia da empresa.'
          : 'Informe seu nome completo.'
      );
      return;
    }
    if (!neighborhood.trim()) {
      setRegError('Informe seu bairro base de atuação.');
      return;
    }
    if (!isOAuthCompletion) {
      if (!email.trim() || !email.includes('@')) {
        setRegError('Informe um e-mail válido.');
        return;
      }
      if (regPassword.length < 8) {
        setRegError('A senha deve ter no mínimo 8 caracteres.');
        return;
      }
    }
    setRegStep(2);
  };

  const handleFinishRegistration = async () => {
    setRegError('');
    const payload: RegisterPayload = {
      email: (oauthUser?.email ?? email).trim(),
      password: isOAuthCompletion ? undefined : regPassword,
      whatsapp: whatsapp.trim(),
      fullName: fullName.trim(),
      kind: accountKind,
      documentNumber: documentNumber.trim(),
      neighborhood: neighborhood.trim(),
      dailyRate,
      teamCount,
      specialties: selectedSpecialties,
      segments: selectedSegments,
      gear: selectedGear,
      certificates: selectedCerts,
      kycFile,
    };

    try {
      setSubmitting(true);
      if (isOAuthCompletion) {
        await onCompleteOAuthProfile(payload);
      } else {
        const result = await onRegisterReal(payload);
        if (result.needsEmailConfirmation) {
          setEmailConfirmNotice(
            `Conta criada para ${payload.email}! Confira seu e-mail para confirmar o cadastro e depois faça login.`
          );
          setLoginEmail(payload.email);
          setMode('login');
        }
      }
    } catch (err) {
      setRegError(err instanceof Error ? err.message : 'Erro ao concluir cadastro.');
    } finally {
      setSubmitting(false);
    }
  };

  /* =======================
     1. TELA DE LOGIN
     ======================= */
  if (mode === 'login') {
    return (
      <div className="flex min-h-full flex-col bg-[#0F2942] text-white lg:grid lg:min-h-dvh lg:grid-cols-12 lg:bg-[#F4F6F8]">
        <DesktopBrandPanel
          title="Contrate e preste serviços em segurança eletrônica com confiança."
          subtitle="A rede operacional que conecta empresas integradoras e técnicos autônomos com negociação estruturada, custódia segura e reputação bilateral."
        />

        {/* Mobile Header */}
        <div className="px-6 safe-top-lg pb-6 lg:hidden">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold text-orange-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            SLZ Service · Segurança Eletrônica
          </div>

          <h1 className="mt-5 font-display text-2xl font-extrabold tracking-tight">
            Acesse sua conta
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
            Contrate técnicos e equipes disponíveis hoje ou negocie suas diárias com pagamento em custódia.
          </p>
        </div>

        <div className="flex flex-1 flex-col rounded-t-3xl bg-[#F4F6F8] px-5 pt-6 pb-8 text-slate-900 lg:col-span-7 lg:items-center lg:justify-center lg:rounded-none lg:px-10">
          <div className="w-full max-w-md space-y-4">
            <div className="hidden lg:block lg:mb-2">
              <h2 className="font-display text-2xl font-extrabold text-[#0F2942]">
                Acesse sua conta
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Entre com sua conta Google ou e-mail cadastrado.
              </p>
            </div>
            {/* Google Sign-In */}
            <button
              type="button"
              disabled={googleLoading || submitting}
              onClick={handleGoogleAuth}
              className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-white py-3 text-sm font-bold text-slate-800 shadow-2xs hover:bg-slate-50 active:scale-[0.99] transition disabled:opacity-60"
            >
              <GoogleIcon />
              {googleLoading ? 'Redirecionando para Google...' : 'Continuar com Google'}
            </button>

            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200" />
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                ou com e-mail
              </span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>

            <form
              onSubmit={handleLoginSubmit}
              className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3.5 shadow-2xs"
            >
              <div>
                <label className="block text-xs font-bold text-slate-700">E-mail</label>
                <div className="relative mt-1">
                  <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    autoComplete="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="seuemail@exemplo.com"
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pr-3 pl-9 text-sm text-slate-900 focus:border-[#0F2942] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-slate-700">Senha</label>
                  <button
                    type="button"
                    onClick={() => {
                      setResetEmailSent(false);
                      setForgotError('');
                      setRecoveryEmail(loginEmail);
                      setMode('forgot');
                    }}
                    className="text-xs font-bold text-[#EA580C] hover:text-[#C2410C]"
                  >
                    Esqueci minha senha
                  </button>
                </div>
                <div className="relative mt-1">
                  <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type={showLoginPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Digite sua senha"
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pr-10 pl-9 text-sm text-slate-900 focus:border-[#0F2942] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label={showLoginPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    onClick={() => setShowLoginPassword((v) => !v)}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-slate-700"
                  >
                    {showLoginPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {emailConfirmNotice && (
                <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                  {emailConfirmNotice}
                </p>
              )}

              {loginError && (
                <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {loginError}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting || googleLoading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#EA580C] py-3.5 text-sm font-bold text-white shadow-xs hover:bg-[#C2410C] active:scale-[0.99] transition disabled:opacity-60"
              >
                {submitting ? 'Entrando...' : 'Entrar na Plataforma'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 text-center">
              <p className="text-xs text-slate-600">Ainda não tem conta de técnico ou empresa?</p>
              <button
                type="button"
                onClick={() => {
                  setRegStep(1);
                  setRegError('');
                  setMode('register');
                }}
                className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl border-2 border-[#0F2942] py-2.5 text-xs font-extrabold text-[#0F2942] hover:bg-[#0F2942] hover:text-white transition"
              >
                Criar Conta Gratuita (Autônomo ou Empresa)
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* =======================
     2. RECUPERAR SENHA
     ======================= */
  if (mode === 'forgot') {
    return (
      <div className="flex min-h-full flex-col bg-[#F4F6F8] lg:grid lg:min-h-dvh lg:grid-cols-12">
        <DesktopBrandPanel
          title="Recupere seu acesso com segurança."
          subtitle="Enviamos um link temporário para seu e-mail cadastrado para que você defina uma nova senha protegida."
        />

        <div className="flex flex-1 flex-col lg:col-span-7">
          <header className="bg-[#0F2942] px-5 safe-top pb-6 text-white lg:border-b lg:border-slate-200 lg:bg-white lg:text-slate-900">
            <div className="mx-auto w-full max-w-md">
              <button
                type="button"
                onClick={() => setMode('login')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white lg:text-slate-600 lg:hover:text-slate-900"
              >
                <ArrowLeft className="h-4 w-4" />
                Voltar para o Login
              </button>
              <div className="mt-4 flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 border border-white/15 lg:bg-[#0F2942] lg:border-transparent">
                  <KeyRound className="h-5 w-5 text-orange-400" />
                </div>
                <div>
                  <h1 className="font-display text-xl font-extrabold">Recuperar Senha</h1>
                  <p className="text-xs text-slate-300 lg:text-slate-500">
                    {resetEmailSent
                      ? 'Verifique sua caixa de entrada'
                      : 'Enviaremos um link seguro de redefinição'}
                  </p>
                </div>
              </div>
            </div>
          </header>

          <div className="flex-1 p-5 lg:flex lg:items-center lg:justify-center">
            <div className="mx-auto w-full max-w-md">
              {!resetEmailSent ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
              <p className="text-xs leading-relaxed text-slate-600">
                Informe o <strong>e-mail</strong> cadastrado na sua conta. Você receberá um link
                seguro para criar uma nova senha.
              </p>
              <div>
                <label className="block text-xs font-bold text-slate-700">
                  E-mail cadastrado
                </label>
                <input
                  type="email"
                  autoComplete="email"
                  value={recoveryEmail}
                  onChange={(e) => setRecoveryEmail(e.target.value)}
                  placeholder="seuemail@exemplo.com"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0F2942] focus:outline-none"
                />
              </div>
              {forgotError && <p className="text-xs font-medium text-rose-600">{forgotError}</p>}
              <button
                type="button"
                disabled={submitting}
                onClick={handleSendResetEmail}
                className="w-full rounded-xl bg-[#EA580C] py-3.5 text-sm font-bold text-white shadow-xs hover:bg-[#C2410C] disabled:opacity-60"
              >
                {submitting ? 'Enviando...' : 'Enviar Link de Recuperação'}
              </button>
            </div>
          ) : (
            <div className="rounded-2xl border border-emerald-200 bg-white p-5 space-y-4 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <h2 className="font-display text-base font-extrabold text-slate-900">
                Link enviado com sucesso
              </h2>
              <p className="text-xs leading-relaxed text-slate-600">
                Se existir uma conta cadastrada para <strong>{recoveryEmail}</strong>, você
                receberá um e-mail com o link para abrir a tela de <strong>Redefinir Senha</strong>.
              </p>
              <button
                type="button"
                onClick={() => setMode('login')}
                className="w-full rounded-xl bg-[#0F2942] py-3 text-sm font-bold text-white"
              >
                Voltar para o Login
              </button>
              <button
                type="button"
                onClick={() => setResetEmailSent(false)}
                className="w-full text-center text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                Tentar com outro e-mail
              </button>
            </div>
          )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* =======================
     3. REDEFINIR SENHA
     ======================= */
  if (mode === 'reset') {
    return (
      <div className="flex min-h-full flex-col bg-[#F4F6F8] lg:grid lg:min-h-dvh lg:grid-cols-12">
        <DesktopBrandPanel
          title="Defina uma nova senha forte."
          subtitle="Sua conta protege suas negociações, contratos em custódia e saldo da carteira."
        />

        <div className="flex flex-1 flex-col lg:col-span-7">
          <header className="bg-[#0F2942] px-5 safe-top pb-6 text-white lg:border-b lg:border-slate-200 lg:bg-white lg:text-slate-900">
            <div className="mx-auto w-full max-w-md">
              <button
                type="button"
                onClick={() => setMode('login')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white lg:text-slate-600 lg:hover:text-slate-900"
              >
                <ArrowLeft className="h-4 w-4" />
                Login
              </button>
              <h1 className="mt-4 font-display text-xl font-extrabold">Redefinir Senha</h1>
              <p className="mt-1 text-xs text-slate-300 lg:text-slate-500">
                Crie uma senha forte para proteger sua conta e sua carteira.
              </p>
            </div>
          </header>

          <div className="flex-1 p-5 lg:flex lg:items-center lg:justify-center">
            <div className="mx-auto w-full max-w-md">
              {resetDone ? (
            <div className="rounded-2xl border border-emerald-200 bg-white p-6 text-center space-y-3">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h2 className="font-display text-lg font-extrabold text-slate-900">
                Senha redefinida com sucesso!
              </h2>
              <p className="text-xs leading-relaxed text-slate-600">
                Sua nova senha já está ativa. Faça login para acessar suas negociações e sua agenda.
              </p>
              <button
                type="button"
                onClick={() => {
                  setResetDone(false);
                  setMode('login');
                }}
                className="mt-2 w-full rounded-xl bg-[#0F2942] py-3.5 text-sm font-bold text-white"
              >
                Ir para o Login
              </button>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700">Nova senha</label>
                <div className="relative mt-1">
                  <input
                    type={showNewPass ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Mínimo 8 caracteres"
                    className="w-full rounded-xl border border-slate-300 py-2.5 pr-10 pl-3.5 text-sm text-slate-900 focus:border-[#0F2942] focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label="Mostrar ou ocultar senha"
                    onClick={() => setShowNewPass((v) => !v)}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400"
                  >
                    {showNewPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Confirmar nova senha
                </label>
                <input
                  type={showNewPass ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repita a nova senha"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0F2942] focus:outline-none"
                />
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5 text-xs">
                <p className="font-bold text-slate-700">Requisitos de segurança:</p>
                {[
                  { ok: hasMinLen, label: 'Mínimo de 8 caracteres' },
                  { ok: hasUpper, label: 'Pelo menos 1 letra maiúscula' },
                  { ok: hasNumber, label: 'Pelo menos 1 número' },
                  { ok: passwordsMatch, label: 'Confirmação igual à nova senha' },
                ].map((rule) => (
                  <div
                    key={rule.label}
                    className={`flex items-center gap-2 ${
                      rule.ok ? 'text-emerald-700 font-semibold' : 'text-slate-500'
                    }`}
                  >
                    <CheckCircle2
                      className={`h-3.5 w-3.5 ${
                        rule.ok ? 'text-emerald-600' : 'text-slate-300'
                      }`}
                    />
                    {rule.label}
                  </div>
                ))}
              </div>

              {resetError && (
                <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {resetError}
                </p>
              )}

              <button
                type="button"
                disabled={!canSaveNewPassword || submitting}
                onClick={handleSaveNewPassword}
                className="w-full rounded-xl bg-[#EA580C] py-3.5 text-sm font-bold text-white shadow-xs hover:bg-[#C2410C] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {submitting ? 'Salvando...' : 'Salvar Nova Senha'}
              </button>
            </div>
          )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* =======================
     4. CADASTRO / COMPLETAR PERFIL GOOGLE (3 ETAPAS)
     ======================= */
  return (
    <div className="flex min-h-full flex-col bg-[#F4F6F8] lg:grid lg:min-h-dvh lg:grid-cols-12">
      <DesktopBrandPanel
        title="Crie seu perfil profissional em 3 passos."
        subtitle="Informe se atua como técnico autônomo ou empresa/equipe, destaque suas especialidades em segurança eletrônica e anexe seus certificados NR-10/NR-35."
      />

      <div className="flex flex-1 flex-col lg:col-span-7 lg:h-dvh lg:overflow-y-auto">
        <header className="sticky top-0 z-20 bg-[#0F2942] px-4 safe-top pb-4 text-white lg:border-b lg:border-slate-200 lg:bg-white lg:text-slate-900">
          <div className="mx-auto w-full max-w-xl">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  if (regStep === 1) {
                    if (isOAuthCompletion) {
                      onSignOutOAuth?.();
                    } else {
                      setMode('login');
                    }
                  } else {
                    setRegStep((s) => (s === 3 ? 2 : 1));
                  }
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-300 hover:text-white lg:text-slate-600 lg:hover:text-slate-900"
              >
                <ArrowLeft className="h-4 w-4" />
                {regStep === 1 ? (isOAuthCompletion ? 'Sair' : 'Login') : 'Voltar'}
              </button>
              <span className="text-[11px] font-bold text-orange-300 lg:text-[#EA580C] tabular-nums">
                Etapa {regStep} de 3
              </span>
            </div>

            <h1 className="mt-2.5 font-display text-lg font-extrabold">
              {regStep === 1 &&
                (isOAuthCompletion
                  ? 'Complete seu Perfil Profissional'
                  : 'Tipo de Conta & Dados')}
              {regStep === 2 && 'Áreas de Atuação & Tags'}
              {regStep === 3 && 'Certificados & Verificação'}
            </h1>

            <div className="mt-3 grid grid-cols-3 gap-2">
              {[
                { num: 1, label: '1. Conta' },
                { num: 2, label: '2. Atuação' },
                { num: 3, label: '3. Certificados' },
              ].map((s) => (
                <div key={s.num}>
                  <div
                    className={`h-1.5 rounded-full transition-colors ${
                      regStep >= s.num ? 'bg-[#EA580C]' : 'bg-white/20 lg:bg-slate-200'
                    }`}
                  />
                  <p
                    className={`mt-1 text-[10px] font-semibold ${
                      regStep >= s.num
                        ? 'text-white lg:text-[#0F2942]'
                        : 'text-slate-400'
                    }`}
                  >
                    {s.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </header>

        <div className="mx-auto w-full max-w-xl flex-1 shrink-0 space-y-4 p-4 pb-10 lg:px-6 lg:py-6">
        {regStep === 1 && (
          <>
            {!isOAuthCompletion && (
              <div className="space-y-3">
                <button
                  type="button"
                  disabled={googleLoading || submitting}
                  onClick={handleGoogleAuth}
                  className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-white py-3 text-sm font-bold text-slate-800 shadow-2xs hover:bg-slate-50 transition disabled:opacity-60"
                >
                  <GoogleIcon />
                  {googleLoading ? 'Conectando com Google...' : 'Cadastrar com Conta Google'}
                </button>
                <div className="flex items-center gap-3">
                  <div className="h-px flex-1 bg-slate-200" />
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    ou preencha com e-mail
                  </span>
                  <div className="h-px flex-1 bg-slate-200" />
                </div>
              </div>
            )}

            {isOAuthCompletion && oauthUser && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                Conectado via Google como <strong>{oauthUser.email}</strong>. Defina seu perfil
                profissional para começar a operar na rede.
              </div>
            )}

            <section className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-bold text-slate-800">Você está cadastrando como:</p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Tanto autônomos quanto empresas podem contratar e também oferecer disponibilidade.
              </p>

              <div className="mt-3 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setAccountKind('autonomo')}
                  className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
                    accountKind === 'autonomo'
                      ? 'border-[#0F2942] bg-[#0F2942]/[0.04] ring-1 ring-[#0F2942]'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0F2942] text-white">
                    <Wrench className="h-4.5 w-4.5" />
                  </div>
                  <span className="mt-2 font-display text-xs font-extrabold text-slate-900">
                    Técnico Autônomo
                  </span>
                  <span className="mt-0.5 text-[10px] text-slate-500">CPF ou MEI individual</span>
                </button>

                <button
                  type="button"
                  onClick={() => setAccountKind('empresa')}
                  className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
                    accountKind === 'empresa'
                      ? 'border-blue-700 bg-blue-50/50 ring-1 ring-blue-700'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-700 text-white">
                    <Building2 className="h-4.5 w-4.5" />
                  </div>
                  <span className="mt-2 font-display text-xs font-extrabold text-slate-900">
                    Empresa / Equipe
                  </span>
                  <span className="mt-0.5 text-[10px] text-slate-500">
                    CNPJ · 1 ou mais técnicos
                  </span>
                </button>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700">
                  {accountKind === 'empresa' ? 'Nome Fantasia da Empresa' : 'Nome Completo'}
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={
                    accountKind === 'empresa' ? 'Nome da sua empresa' : 'Seu nome completo'
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0F2942] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700">
                    {accountKind === 'empresa' ? 'CNPJ (privado)' : 'CPF ou MEI (privado)'}
                  </label>
                  <input
                    type="text"
                    value={documentNumber}
                    onChange={(e) => setDocumentNumber(e.target.value)}
                    placeholder={
                      accountKind === 'empresa' ? '00.000.000/0001-00' : '000.000.000-00'
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs tabular-nums text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700">
                    Bairro (São Luís)
                  </label>
                  <input
                    type="text"
                    value={neighborhood}
                    onChange={(e) => setNeighborhood(e.target.value)}
                    placeholder="Ex: Renascença, Cohama..."
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {!isOAuthCompletion && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700">E-mail</label>
                    <input
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="contato@email.com"
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                    />
                  </div>
                )}
                <div className={isOAuthCompletion ? 'col-span-2' : ''}>
                  <label className="block text-xs font-bold text-slate-700">
                    WhatsApp (privado)
                  </label>
                  <input
                    type="tel"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="(98) 99999-0000"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs tabular-nums text-slate-900"
                  />
                </div>
              </div>

              {!isOAuthCompletion && (
                <div>
                  <label className="block text-xs font-bold text-slate-700">Senha de acesso</label>
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Mínimo 8 caracteres"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
              )}

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2.5">
                {accountKind === 'empresa' && (
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">
                      Quantos técnicos na equipe?
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setTeamCount((n) => Math.max(1, n - 1))}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-300 bg-white font-bold text-slate-700"
                      >
                        −
                      </button>
                      <span className="min-w-6 text-center font-display text-sm font-extrabold text-[#0F2942] tabular-nums">
                        {teamCount}
                      </span>
                      <button
                        type="button"
                        onClick={() => setTeamCount((n) => Math.min(25, n + 1))}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-300 bg-white font-bold text-slate-700"
                      >
                        +
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between gap-3">
                  <label className="text-xs font-bold text-slate-800">
                    {accountKind === 'empresa'
                      ? 'Diária por técnico (R$)'
                      : 'Sua diária base (R$)'}
                  </label>
                  <input
                    type="number"
                    min={40}
                    step={10}
                    value={dailyRate}
                    onChange={(e) => setDailyRate(Math.max(40, Number(e.target.value)))}
                    className="w-28 rounded-lg border border-[#0F2942] bg-white px-2.5 py-1.5 text-right font-display text-sm font-extrabold text-[#0F2942] tabular-nums"
                  />
                </div>
                {accountKind === 'empresa' && (
                  <p className="text-[11px] text-slate-500 tabular-nums">
                    Quem contratar poderá escolher de 1 até {teamCount} técnicos (equipe inteira:{' '}
                    <strong className="text-slate-800">{formatBRL(teamCount * dailyRate)}</strong>
                    /dia).
                  </p>
                )}
              </div>
            </section>
          </>
        )}

        {regStep === 2 && (
          <>
            <section className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Principais Áreas de Atuação
                </h2>
                <span className="text-[11px] font-bold text-[#EA580C] tabular-nums">
                  {selectedSpecialties.length} selecionadas
                </span>
              </div>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Selecione as tags técnicas que aparecerão no seu perfil e nos filtros de busca.
              </p>

              <div className="mt-3 flex flex-wrap gap-2">
                {ALL_SPECIALTIES.map((spec) => {
                  const active = selectedSpecialties.includes(spec);
                  return (
                    <button
                      key={spec}
                      type="button"
                      onClick={() => toggleSpecialty(spec)}
                      className={`inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        active
                          ? 'border-[#0F2942] bg-[#0F2942] text-white shadow-2xs'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      {active && <Check className="h-3.5 w-3.5 text-orange-400" />}
                      {spec}
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Segmentos que Atende
                </h2>
                <span className="text-[11px] font-bold text-blue-700 tabular-nums">
                  {selectedSegments.length} selecionados
                </span>
              </div>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Ex.: corporativo, condominial, residencial ou obras industriais.
              </p>

              <div className="mt-3 flex flex-wrap gap-2">
                {ALL_SEGMENTS.map((seg) => {
                  const active = selectedSegments.includes(seg);
                  return (
                    <button
                      key={seg}
                      type="button"
                      onClick={() => toggleSegment(seg)}
                      className={`inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        active
                          ? 'border-blue-700 bg-blue-700 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      {active && <Check className="h-3.5 w-3.5" />}
                      {seg}
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-4">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Estrutura & Ferramentas Próprias
              </h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {COMMON_GEAR.map((gear) => {
                  const active = selectedGear.includes(gear);
                  return (
                    <button
                      key={gear}
                      type="button"
                      onClick={() => toggleGear(gear)}
                      className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                        active
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                          : 'border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      {active && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
                      {gear}
                    </button>
                  );
                })}
              </div>
            </section>
          </>
        )}

        {regStep === 3 && (
          <>
            <section className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-center gap-2">
                <Award className="h-4.5 w-4.5 text-[#EA580C]" />
                <div>
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                    Certificados & Normas Regulamentadoras
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Anexe o PDF ou imagem (até 5 MB) para validação segura no Storage privado.
                  </p>
                </div>
              </div>

              <div className="mt-3 space-y-2">
                {COMMON_CERTIFICATES.map((cert) => {
                  const activeCert = selectedCerts.find((c) => c.id === cert.id);
                  return (
                    <div
                      key={cert.id}
                      className={`rounded-xl border p-3 transition ${
                        activeCert
                          ? 'border-[#0F2942] bg-[#0F2942]/[0.03]'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => toggleCertificate(cert)}
                          className="flex flex-1 items-center gap-2.5 text-left"
                        >
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                              activeCert
                                ? 'border-[#0F2942] bg-[#0F2942] text-white'
                                : 'border-slate-300 bg-white'
                            }`}
                          >
                            {activeCert && <Check className="h-3.5 w-3.5" />}
                          </span>
                          <div>
                            <p className="text-xs font-bold text-slate-900">{cert.code}</p>
                            <p className="text-[11px] text-slate-500">{cert.name}</p>
                          </div>
                        </button>

                        {activeCert && (
                          <label
                            className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-[10px] font-bold ${
                              activeCert.fileName
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-orange-100 text-[#C2410C]'
                            }`}
                          >
                            <input
                              type="file"
                              accept=".pdf,image/jpeg,image/png,image/webp"
                              className="hidden"
                              onChange={(e) =>
                                handleCertFileChange(cert.id, e.target.files?.[0] ?? null)
                              }
                            />
                            {activeCert.fileName ? (
                              <>
                                <FileCheck2 className="h-3.5 w-3.5" />
                                Enviado
                              </>
                            ) : (
                              <>
                                <Upload className="h-3 w-3" />
                                Anexar PDF
                              </>
                            )}
                          </label>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={customCertCode}
                  onChange={(e) => setCustomCertCode(e.target.value)}
                  placeholder="Outro certificado (ex: Furukawa)"
                  className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
                <button
                  type="button"
                  onClick={addCustomCertificate}
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Adicionar
                </button>
              </div>

              {selectedCerts.filter((c) => c.id.startsWith('custom-')).length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {selectedCerts
                    .filter((c) => c.id.startsWith('custom-'))
                    .map((c) => (
                      <span
                        key={c.id}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-bold text-emerald-800"
                      >
                        <FileCheck2 className="h-3 w-3" />
                        {c.code}
                      </span>
                    ))}
                </div>
              )}
            </section>

            {/* Real KYC Document Upload (Private Storage Bucket) */}
            <section className="rounded-2xl border border-slate-200 bg-white p-4">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Verificação de Identidade (KYC Privado)
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Armazenado em bucket privado (acesso restrito). Necessário para aprovação do selo
                verificado.
              </p>

              <label
                className={`mt-3 flex w-full cursor-pointer items-center justify-between rounded-xl border p-3.5 text-left transition ${
                  kycFile
                    ? 'border-emerald-300 bg-emerald-50'
                    : 'border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100'
                }`}
              >
                <input
                  type="file"
                  accept=".pdf,image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => setKycFile(e.target.files?.[0] ?? null)}
                />
                <div className="flex items-center gap-2.5 min-w-0">
                  <Camera
                    className={`h-5 w-5 shrink-0 ${kycFile ? 'text-emerald-600' : 'text-slate-500'}`}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900">
                      {accountKind === 'empresa'
                        ? 'Enviar Cartão CNPJ ou Contrato Social'
                        : 'Enviar Documento (RG/CNH) ou Comprovante MEI'}
                    </p>
                    <p className="truncate text-[11px] text-slate-600">
                      {kycFile ? kycFile.name : 'Toque para selecionar PDF ou foto (opcional agora)'}
                    </p>
                  </div>
                </div>
                {kycFile && <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />}
              </label>
            </section>
          </>
        )}
      </div>

      <div className="sticky bottom-0 z-20 border-t border-slate-200 bg-white p-4 safe-bottom">
        <div className="mx-auto w-full max-w-xl space-y-2">
          {regError && (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {regError}
            </p>
          )}
          {regStep === 1 ? (
            <button
              type="button"
              onClick={handleAdvanceStep1}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#EA580C] py-3.5 text-sm font-bold text-white shadow-xs hover:bg-[#C2410C]"
            >
              Continuar para Etapa 2
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : regStep === 2 ? (
            <button
              type="button"
              onClick={() => {
                setRegError('');
                setRegStep(3);
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#EA580C] py-3.5 text-sm font-bold text-white shadow-xs hover:bg-[#C2410C]"
            >
              Continuar para Etapa 3
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={handleFinishRegistration}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3.5 text-sm font-bold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-60"
            >
              <ShieldCheck className="h-4.5 w-4.5" />
              {submitting ? 'Salvando no Supabase...' : 'Finalizar Cadastro e Entrar'}
            </button>
          )}
        </div>
      </div>
      </div>
    </div>
  );
}
