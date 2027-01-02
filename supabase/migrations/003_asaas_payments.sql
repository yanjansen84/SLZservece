-- ============================================================================
-- SLZ Service — Migração 003: Integração Asaas (Pix Real, Custódia e Webhooks)
-- ============================================================================

alter table public.profile_private_settings
  add column if not exists asaas_customer_id text;

create table if not exists public.asaas_payment_intents (
  id uuid primary key default gen_random_uuid(),
  negotiation_id uuid not null references public.negotiations(id) on delete cascade,
  contractor_id uuid not null references public.profiles(id) on delete restrict,
  asaas_payment_id text not null unique,
  amount numeric(10,2) not null check (amount > 0),
  pix_payload text,
  pix_qr_code_base64 text,
  expires_at timestamptz,
  status text not null default 'PENDING' check (
    status in ('PENDING', 'RECEIVED', 'CONFIRMED', 'OVERDUE', 'REFUNDED')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_asaas_intents_neg on public.asaas_payment_intents (negotiation_id, created_at desc);

alter table public.asaas_payment_intents enable row level security;
revoke select on public.asaas_payment_intents from anon;

create policy "Contratante lê próprias cobranças Pix"
  on public.asaas_payment_intents for select to authenticated
  using (auth.uid() = contractor_id);

-- Restringir confirm_escrow_payment do cliente autenticado APENAS para saldo de carteira
-- (Pagamentos via Pix só são confirmados pelo webhook oficial do Asaas)
create or replace function public.confirm_escrow_payment(
  p_negotiation_id uuid,
  p_paid_with text default 'carteira',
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
  v_priv_addr text;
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

  if p_paid_with <> 'carteira' then
    raise exception 'Pagamentos via Pix devem ser confirmados pelo fluxo seguro do Asaas';
  end if;

  perform set_config('app.trusted_rpc', 'true', true);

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

  select coalesce(sum(net_amount), 0) into v_available_balance
  from public.wallet_transactions
  where profile_id = v_uid
    and kind in ('entrada', 'saida', 'saque');

  if v_available_balance < v_contractor_total then
    raise exception 'Saldo insuficiente na carteira';
  end if;

  select short_name into v_contractor_name from public.profiles where id = v_neg.contractor_id;
  select short_name into v_executor_name from public.profiles where id = v_neg.executor_id;
  select full_address into v_priv_addr
  from public.negotiation_private_addresses
  where negotiation_id = v_neg.id;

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
    coalesce(nullif(v_priv_addr, ''), 'Endereço confirmado no bairro ' || v_neg.neighborhood || ' — São Luís/MA'),
    v_neg.specialty, v_neg.scope, v_neg.current_daily_rate, v_fee,
    v_fee, v_contractor_total, v_executor_net, 'carteira', p_asaas_payment_id
  )
  returning id into v_order_id;

  insert into public.wallet_transactions (
    profile_id, order_id, os_code, title, subtitle, kind, gross_amount, fee_amount, net_amount
  ) values (
    v_neg.contractor_id, v_order_id, v_neg.os_code,
    v_neg.os_code || ' — Contratação ' || coalesce(v_executor_name, ''),
    'Pago com saldo da carteira · Taxa 5%',
    'saida', v_neg.current_daily_rate, v_fee, -v_contractor_total
  );

  insert into public.wallet_transactions (
    profile_id, order_id, os_code, title, subtitle, kind, gross_amount, fee_amount, net_amount
  ) values (
    v_neg.contractor_id, v_order_id, v_neg.os_code,
    v_neg.os_code || ' — ' || coalesce(v_executor_name, ''),
    'Custódia ativa (CARTEIRA) · Taxa 5%',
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
    ' confirmado em custódia (CARTEIRA). Endereço liberado na OS!',
    'system'
  );

  return v_order_id;
end;
$$;

-- Função exclusiva do webhook Asaas (service_role) para confirmar Pix recebido com idempotência
create or replace function public.confirm_escrow_from_webhook(
  p_negotiation_id uuid,
  p_asaas_payment_id text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_neg public.negotiations%rowtype;
  v_existing_order_id uuid;
  v_priv_addr text;
  v_contractor_name text;
  v_executor_name text;
  v_fee numeric(10,2);
  v_contractor_total numeric(10,2);
  v_executor_net numeric(10,2);
  v_order_id uuid;
begin
  perform set_config('app.trusted_rpc', 'true', true);

  select * into v_neg
  from public.negotiations
  where id = p_negotiation_id
  for update;

  if not found then
    raise exception 'Negociação não encontrada';
  end if;

  update public.asaas_payment_intents
  set status = 'RECEIVED', updated_at = now()
  where asaas_payment_id = p_asaas_payment_id;

  select id into v_existing_order_id
  from public.service_orders
  where negotiation_id = v_neg.id;

  if v_existing_order_id is not null then
    return v_existing_order_id;
  end if;

  v_fee := round(v_neg.current_daily_rate * 0.05, 2);
  v_contractor_total := v_neg.current_daily_rate + v_fee;
  v_executor_net := v_neg.current_daily_rate - v_fee;

  select short_name into v_contractor_name from public.profiles where id = v_neg.contractor_id;
  select short_name into v_executor_name from public.profiles where id = v_neg.executor_id;
  select full_address into v_priv_addr
  from public.negotiation_private_addresses
  where negotiation_id = v_neg.id;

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
    coalesce(nullif(v_priv_addr, ''), 'Endereço confirmado no bairro ' || v_neg.neighborhood || ' — São Luís/MA'),
    v_neg.specialty, v_neg.scope, v_neg.current_daily_rate, v_fee,
    v_fee, v_contractor_total, v_executor_net, 'pix', p_asaas_payment_id
  )
  returning id into v_order_id;

  insert into public.wallet_transactions (
    profile_id, order_id, os_code, title, subtitle, kind, gross_amount, fee_amount, net_amount
  ) values (
    v_neg.contractor_id, v_order_id, v_neg.os_code,
    v_neg.os_code || ' — ' || coalesce(v_executor_name, ''),
    'Pix confirmado via Asaas · Em custódia (taxa 5%)',
    'custodia_pago', v_neg.current_daily_rate, v_fee, -v_contractor_total
  );

  insert into public.wallet_transactions (
    profile_id, order_id, os_code, title, subtitle, kind, gross_amount, fee_amount, net_amount
  ) values (
    v_neg.executor_id, v_order_id, v_neg.os_code,
    v_neg.os_code || ' — ' || coalesce(v_contractor_name, ''),
    'Pix em custódia (aguardando execução · taxa 5%)',
    'custodia_receber', v_neg.current_daily_rate, v_fee, v_executor_net
  );

  insert into public.negotiation_messages (
    negotiation_id, sender_id, sender_name, body, msg_type
  ) values (
    v_neg.id, null, 'Sistema',
    'Pix de R$ ' || replace(to_char(v_contractor_total, 'FM999990D00'), '.', ',') ||
    ' confirmado pelo Asaas em custódia. Endereço liberado na OS!',
    'system'
  );

  return v_order_id;
end;
$$;

revoke all on function public.confirm_escrow_from_webhook(uuid, text) from public, anon, authenticated;
grant execute on function public.confirm_escrow_from_webhook(uuid, text) to service_role;
