-- ============================================================================
-- SLZ Service — Schema Inicial Unificado (PostgreSQL / Supabase)
-- Arquitetura: Rede P2P/B2B de Segurança Eletrônica (Autônomos & Empresas)
-- Comissão dividida 5% / 5% · Custódia (Escrow) · Avaliação Mútua Cega
-- ============================================================================

create extension if not exists "pgcrypto";

create sequence if not exists public.os_code_seq start with 1051;

-- ============================================================================
-- 1. PERFIS PROFISSIONAIS (Unificado: Técnico Autônomo ou Empresa / Equipe)
-- ============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  short_name text not null,
  kind text not null check (kind in ('autonomo', 'empresa')) default 'autonomo',
  document_number text,
  document_verified boolean not null default false,
  avatar_url text,
  avatar_initials text not null default 'SL',
  avatar_bg text not null default '#0F2942',
  bio text not null default '',
  neighborhood text not null default 'Renascença',
  city text not null default 'São Luís - MA',
  available_today boolean not null default true,
  available_dates text[] not null default array['Hoje', 'Amanhã'],
  available_technicians integer not null default 1 check (available_technicians >= 1 and available_technicians <= 50),
  per_technician_rate numeric(10,2) not null default 260.00 check (per_technician_rate >= 0),
  specialties text[] not null default array['CFTV IP'],
  segments text[] not null default array['Corporativo'],
  gear_badges text[] not null default array[]::text[],
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Dados sensíveis de faturamento, KYC e subconta intermediadora (privado ao dono)
create table if not exists public.profile_private_settings (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  email text,
  whatsapp text,
  pix_key text,
  kyc_doc_path text,
  kyc_selfie_path text,
  kyc_status text not null default 'pendente' check (kyc_status in ('pendente', 'em_analise', 'aprovado', 'recusado')),
  asaas_subaccount_id text,
  asaas_wallet_id text,
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- 2. CERTIFICADOS TÉCNICOS (NR-10, NR-35, Intelbras, CFT/CREA...)
-- ============================================================================
create table if not exists public.profile_certificates (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  code text not null,
  name text not null,
  file_path text,
  verified boolean not null default false,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 3. FAVORITOS (Recontratação rápida de parceiros)
-- ============================================================================
create table if not exists public.favorites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  favorite_profile_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, favorite_profile_id),
  check (user_id <> favorite_profile_id)
);

-- ============================================================================
-- 4. NEGOCIAÇÕES & CHAT ESTRUTURADO
-- ============================================================================
create table if not exists public.negotiations (
  id uuid primary key default gen_random_uuid(),
  os_code text not null unique default ('OS #' || nextval('public.os_code_seq')::text),
  project_name text,
  contractor_id uuid not null references public.profiles(id) on delete restrict,
  executor_id uuid not null references public.profiles(id) on delete restrict,
  offer_label text not null,
  team_size integer not null default 1 check (team_size >= 1),
  date_label text not null,
  time_window text not null default '08:00 às 17:00',
  neighborhood text not null,
  full_address text not null default '',
  specialty text not null,
  scope text not null,
  materials_note text not null default '',
  current_daily_rate numeric(10,2) not null check (current_daily_rate > 0),
  status text not null default 'aguardando_executor' check (
    status in (
      'aguardando_executor',
      'aguardando_contratante',
      'aceito_aguardando_pagto',
      'pago_em_custodia',
      'recusado'
    )
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (contractor_id <> executor_id)
);

create table if not exists public.negotiation_messages (
  id uuid primary key default gen_random_uuid(),
  negotiation_id uuid not null references public.negotiations(id) on delete cascade,
  sender_id uuid references public.profiles(id) on delete set null,
  sender_name text not null,
  body text not null,
  msg_type text not null default 'text' check (msg_type in ('text', 'proposal', 'system')),
  proposal_amount numeric(10,2),
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 5. ORDENS DE SERVIÇO (OS EM CAMPO + CUSTÓDIA 5% / 5%)
-- ============================================================================
create table if not exists public.service_orders (
  id uuid primary key default gen_random_uuid(),
  negotiation_id uuid unique references public.negotiations(id) on delete set null,
  os_code text not null unique,
  project_name text,
  contractor_id uuid not null references public.profiles(id) on delete restrict,
  executor_id uuid not null references public.profiles(id) on delete restrict,
  offer_label text not null,
  team_size integer not null default 1,
  date_label text not null,
  time_window text not null,
  neighborhood text not null,
  full_address text not null,
  specialty text not null,
  scope text not null,
  daily_rate numeric(10,2) not null check (daily_rate > 0),
  contractor_fee numeric(10,2) not null,
  executor_fee numeric(10,2) not null,
  contractor_total numeric(10,2) not null,
  executor_net numeric(10,2) not null,
  status text not null default 'confirmado' check (
    status in (
      'confirmado',
      'a_caminho',
      'checkin_feito',
      'fotos_enviadas',
      'concluido',
      'em_mediacao'
    )
  ),
  checkin_at timestamptz,
  evidence_photos text[] not null default array[]::text[],
  paid_with text not null default 'pix' check (paid_with in ('pix', 'carteira', 'cartao')),
  asaas_payment_id text,
  dispute_reason text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

-- ============================================================================
-- 6. PORTFÓLIO VERIFICADO (Fotos de instalações executadas)
-- ============================================================================
create table if not exists public.portfolio_items (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  order_id uuid references public.service_orders(id) on delete set null,
  title text not null,
  category text not null,
  image_url text not null,
  location text not null default 'São Luís',
  client_name text,
  verified_on_platform boolean not null default false,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 7. AVALIAÇÕES MÚTUAS CEGAS (Blind Review Bilateral)
-- ============================================================================
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.service_orders(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete restrict,
  target_id uuid not null references public.profiles(id) on delete restrict,
  role_evaluated text not null check (role_evaluated in ('executor', 'contratante')),
  rating numeric(2,1) not null check (rating >= 1.0 and rating <= 5.0),
  comment text not null default '',
  criteria jsonb not null default '[]'::jsonb,
  is_public boolean not null default false,
  reveal_at timestamptz not null default (now() + interval '7 days'),
  created_at timestamptz not null default now(),
  unique (order_id, author_id),
  check (author_id <> target_id)
);

create or replace function public.reveal_mutual_reviews()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  review_count integer;
begin
  select count(*) into review_count
  from public.reviews
  where order_id = new.order_id;

  if review_count >= 2 then
    update public.reviews
    set is_public = true
    where order_id = new.order_id;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_reveal_mutual_reviews on public.reviews;
create trigger trg_reveal_mutual_reviews
after insert on public.reviews
for each row execute function public.reveal_mutual_reviews();

-- ============================================================================
-- 8. EXTRATO DA CARTEIRA UNIFICADA (Ledger Financeiro)
-- ============================================================================
create table if not exists public.wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete restrict,
  order_id uuid references public.service_orders(id) on delete set null,
  os_code text,
  title text not null,
  subtitle text not null default '',
  kind text not null check (
    kind in ('entrada', 'saida', 'custodia_receber', 'custodia_pago', 'saque')
  ),
  gross_amount numeric(10,2) not null,
  fee_amount numeric(10,2) not null default 0,
  net_amount numeric(10,2) not null,
  asaas_transfer_id text,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 9. FUNÇÕES TRANSACIONAIS SEGURAS (Split 5%/5% + Custódia + Saque Pix)
-- ============================================================================
create or replace function public.confirm_escrow_payment(
  p_negotiation_id uuid,
  p_paid_with text default 'pix',
  p_asaas_payment_id text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_neg public.negotiations%rowtype;
  v_contractor_name text;
  v_executor_name text;
  v_fee numeric(10,2);
  v_contractor_total numeric(10,2);
  v_executor_net numeric(10,2);
  v_available_balance numeric(10,2);
  v_order_id uuid;
begin
  if v_uid is null then
    raise exception 'Usuário não autenticado';
  end if;

  select * into v_neg
  from public.negotiations
  where id = p_negotiation_id
  for update;

  if not found then
    raise exception 'Negociação não encontrada';
  end if;

  if v_neg.contractor_id <> v_uid then
    raise exception 'Apenas o contratante pode confirmar o pagamento em custódia';
  end if;

  if v_neg.status = 'pago_em_custodia' then
    raise exception 'Esta negociação já foi paga em custódia';
  end if;

  v_fee := round(v_neg.current_daily_rate * 0.05, 2);
  v_contractor_total := v_neg.current_daily_rate + v_fee;
  v_executor_net := v_neg.current_daily_rate - v_fee;

  if p_paid_with = 'carteira' then
    select coalesce(sum(net_amount), 0) into v_available_balance
    from public.wallet_transactions
    where profile_id = v_uid
      and kind in ('entrada', 'saida', 'saque');

    if v_available_balance < v_contractor_total then
      raise exception 'Saldo insuficiente na carteira';
    end if;
  end if;

  select short_name into v_contractor_name from public.profiles where id = v_neg.contractor_id;
  select short_name into v_executor_name from public.profiles where id = v_neg.executor_id;

  update public.negotiations
  set status = 'pago_em_custodia', updated_at = now()
  where id = v_neg.id;

  insert into public.service_orders (
    negotiation_id, os_code, project_name, contractor_id, executor_id,
    offer_label, team_size, date_label, time_window, neighborhood,
    full_address, specialty, scope, daily_rate, contractor_fee,
    executor_fee, contractor_total, executor_net, paid_with, asaas_payment_id
  )
  values (
    v_neg.id, v_neg.os_code, v_neg.project_name, v_neg.contractor_id, v_neg.executor_id,
    v_neg.offer_label, v_neg.team_size, v_neg.date_label, v_neg.time_window, v_neg.neighborhood,
    coalesce(nullif(v_neg.full_address, ''), 'Endereço confirmado no bairro ' || v_neg.neighborhood || ' — São Luís/MA'),
    v_neg.specialty, v_neg.scope, v_neg.current_daily_rate, v_fee,
    v_fee, v_contractor_total, v_executor_net, p_paid_with, p_asaas_payment_id
  )
  returning id into v_order_id;

  if p_paid_with = 'carteira' then
    insert into public.wallet_transactions (
      profile_id, order_id, os_code, title, subtitle, kind, gross_amount, fee_amount, net_amount
    ) values (
      v_neg.contractor_id, v_order_id, v_neg.os_code,
      v_neg.os_code || ' — Contratação ' || coalesce(v_executor_name, ''),
      'Pago com saldo da carteira · Taxa 5%',
      'saida', v_neg.current_daily_rate, v_fee, -v_contractor_total
    );
  end if;

  insert into public.wallet_transactions (
    profile_id, order_id, os_code, title, subtitle, kind, gross_amount, fee_amount, net_amount
  ) values (
    v_neg.contractor_id, v_order_id, v_neg.os_code,
    v_neg.os_code || ' — ' || coalesce(v_executor_name, ''),
    'Custódia ativa (' || upper(p_paid_with) || ') · Taxa 5%',
    'custodia_pago', v_neg.current_daily_rate, v_fee, -v_contractor_total
  );

  insert into public.wallet_transactions (
    profile_id, order_id, os_code, title, subtitle, kind, gross_amount, fee_amount, net_amount
  ) values (
    v_neg.executor_id, v_order_id, v_neg.os_code,
    v_neg.os_code || ' — ' || coalesce(v_contractor_name, ''),
    'Em custódia (aguardando execução · taxa 5%)',
    'custodia_receber', v_neg.current_daily_rate, v_fee, v_executor_net
  );

  insert into public.negotiation_messages (
    negotiation_id, sender_id, sender_name, body, msg_type
  ) values (
    v_neg.id, null, 'Sistema',
    'Pagamento de R$ ' || replace(to_char(v_contractor_total, 'FM999990D00'), '.', ',') ||
    ' confirmado em custódia (' || upper(p_paid_with) || '). Endereço liberado na OS!',
    'system'
  );

  return v_order_id;
end;
$$;

create or replace function public.release_order_payment(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_ord public.service_orders%rowtype;
  v_contractor_name text;
begin
  if v_uid is null then
    raise exception 'Usuário não autenticado';
  end if;

  select * into v_ord
  from public.service_orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'OS não encontrada';
  end if;

  if v_ord.contractor_id <> v_uid then
    raise exception 'Apenas o contratante pode liberar o pagamento';
  end if;

  if v_ord.status in ('concluido', 'em_mediacao') then
    raise exception 'Esta OS não pode ser liberada no status atual';
  end if;

  select short_name into v_contractor_name from public.profiles where id = v_ord.contractor_id;

  update public.service_orders
  set status = 'concluido', completed_at = now()
  where id = v_ord.id;

  delete from public.wallet_transactions
  where order_id = v_ord.id
    and kind in ('custodia_receber', 'custodia_pago');

  insert into public.wallet_transactions (
    profile_id, order_id, os_code, title, subtitle, kind, gross_amount, fee_amount, net_amount
  ) values (
    v_ord.executor_id, v_ord.id, v_ord.os_code,
    v_ord.os_code || ' — ' || coalesce(v_contractor_name, ''),
    'Diária liberada · Taxa plataforma 5%',
    'entrada', v_ord.daily_rate, v_ord.executor_fee, v_ord.executor_net
  );
end;
$$;

create or replace function public.request_pix_withdrawal(
  p_amount numeric,
  p_pix_key text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_available_balance numeric(10,2);
  v_tx_id uuid;
begin
  if v_uid is null then
    raise exception 'Usuário não autenticado';
  end if;

  if p_amount <= 0 then
    raise exception 'Valor de saque inválido';
  end if;

  select coalesce(sum(net_amount), 0) into v_available_balance
  from public.wallet_transactions
  where profile_id = v_uid
    and kind in ('entrada', 'saida', 'saque');

  if v_available_balance < p_amount then
    raise exception 'Saldo insuficiente para saque';
  end if;

  insert into public.wallet_transactions (
    profile_id, title, subtitle, kind, gross_amount, fee_amount, net_amount
  ) values (
    v_uid,
    'Saque via Pix — ' || p_pix_key,
    'Solicitação registrada na subconta da intermediadora',
    'saque', p_amount, 0, -p_amount
  )
  returning id into v_tx_id;

  return v_tx_id;
end;
$$;

-- ============================================================================
-- ÍNDICES DE PERFORMANCE
-- ============================================================================
create index if not exists idx_profiles_available on public.profiles (available_today, kind);
create index if not exists idx_negotiations_participants on public.negotiations (contractor_id, executor_id);
create index if not exists idx_neg_messages_thread on public.negotiation_messages (negotiation_id, created_at);
create index if not exists idx_orders_participants on public.service_orders (contractor_id, executor_id, status);
create index if not exists idx_reviews_target on public.reviews (target_id, role_evaluated, is_public);
create index if not exists idx_wallet_profile on public.wallet_transactions (profile_id, created_at desc);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.profile_private_settings enable row level security;
alter table public.profile_certificates enable row level security;
alter table public.favorites enable row level security;
alter table public.negotiations enable row level security;
alter table public.negotiation_messages enable row level security;
alter table public.service_orders enable row level security;
alter table public.portfolio_items enable row level security;
alter table public.reviews enable row level security;
alter table public.wallet_transactions enable row level security;

create policy "Perfis visíveis na vitrine"
  on public.profiles for select using (true);
create policy "Usuário cria próprio perfil"
  on public.profiles for insert with check (auth.uid() = id);
create policy "Usuário edita próprio perfil"
  on public.profiles for update using (auth.uid() = id);

create policy "Dono lê próprias configurações privadas"
  on public.profile_private_settings for select using (auth.uid() = profile_id);
create policy "Dono insere próprias configurações privadas"
  on public.profile_private_settings for insert with check (auth.uid() = profile_id);
create policy "Dono atualiza próprias configurações privadas"
  on public.profile_private_settings for update using (auth.uid() = profile_id);

create policy "Certificados visíveis na vitrine"
  on public.profile_certificates for select using (true);
create policy "Dono gerencia próprios certificados"
  on public.profile_certificates for all using (auth.uid() = profile_id)
  with check (auth.uid() = profile_id);

create policy "Portfólio visível na vitrine"
  on public.portfolio_items for select using (true);
create policy "Dono gerencia próprio portfólio"
  on public.portfolio_items for all using (auth.uid() = profile_id)
  with check (auth.uid() = profile_id);

create policy "Usuário gerencia próprios favoritos"
  on public.favorites for all using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Participantes veem suas negociações"
  on public.negotiations for select
  using (auth.uid() = contractor_id or auth.uid() = executor_id);
create policy "Contratante cria negociação"
  on public.negotiations for insert
  with check (auth.uid() = contractor_id);
create policy "Participantes atualizam negociação"
  on public.negotiations for update
  using (auth.uid() = contractor_id or auth.uid() = executor_id);

create policy "Participantes leem mensagens da negociação"
  on public.negotiation_messages for select
  using (
    exists (
      select 1 from public.negotiations n
      where n.id = negotiation_id
        and (n.contractor_id = auth.uid() or n.executor_id = auth.uid())
    )
  );
create policy "Participantes enviam mensagens na negociação"
  on public.negotiation_messages for insert
  with check (
    auth.uid() = sender_id
    and exists (
      select 1 from public.negotiations n
      where n.id = negotiation_id
        and (n.contractor_id = auth.uid() or n.executor_id = auth.uid())
    )
  );

create policy "Participantes veem suas OS"
  on public.service_orders for select
  using (auth.uid() = contractor_id or auth.uid() = executor_id);
create policy "Participantes atualizam andamento da OS"
  on public.service_orders for update
  using (auth.uid() = contractor_id or auth.uid() = executor_id);

create policy "Avaliações respeitam regra cega"
  on public.reviews for select
  using (is_public = true or reveal_at <= now() or auth.uid() = author_id);
create policy "Participante avalia OS concluída"
  on public.reviews for insert
  with check (
    auth.uid() = author_id
    and exists (
      select 1 from public.service_orders o
      where o.id = order_id
        and o.status = 'concluido'
        and (o.contractor_id = auth.uid() or o.executor_id = auth.uid())
    )
  );

create policy "Dono lê próprio extrato financeiro"
  on public.wallet_transactions for select
  using (auth.uid() = profile_id);

-- ============================================================================
-- STORAGE BUCKETS (Portfólio público, Certificados e KYC privados)
-- ============================================================================
insert into storage.buckets (id, name, public)
values
  ('portfolio', 'portfolio', true),
  ('certificates', 'certificates', false),
  ('kyc_docs', 'kyc_docs', false)
on conflict (id) do nothing;

create policy "Leitura pública das fotos de portfólio"
  on storage.objects for select
  using (bucket_id = 'portfolio');

create policy "Usuário envia fotos na própria pasta de portfólio"
  on storage.objects for insert
  with check (
    bucket_id = 'portfolio'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Usuário envia certificados na própria pasta"
  on storage.objects for insert
  with check (
    bucket_id in ('certificates', 'kyc_docs')
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Usuário lê próprios certificados e documentos KYC"
  on storage.objects for select
  using (
    bucket_id in ('certificates', 'kyc_docs')
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- ============================================================================
-- REALTIME (Chat de negociação e status da OS em tempo real)
-- ============================================================================
alter publication supabase_realtime add table public.negotiations;
alter publication supabase_realtime add table public.negotiation_messages;
alter publication supabase_realtime add table public.service_orders;
