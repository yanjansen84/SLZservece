-- ============================================================================
-- SLZ Service — Migração 002: Hardening de Segurança, RLS Estrito e Anti-Tamper
-- ============================================================================

-- 1. Mover CPF/CNPJ (document_number) para tabela estritamente privada
alter table public.profile_private_settings
  add column if not exists document_number text;

update public.profile_private_settings ps
set document_number = p.document_number
from public.profiles p
where ps.profile_id = p.id
  and p.document_number is not null
  and ps.document_number is null;

alter table public.profiles
  drop column if exists document_number;

-- 2. Proteger endereço exato antes do pagamento em custódia
create table if not exists public.negotiation_private_addresses (
  negotiation_id uuid primary key references public.negotiations(id) on delete cascade,
  full_address text not null,
  created_at timestamptz not null default now()
);

insert into public.negotiation_private_addresses (negotiation_id, full_address)
select id, full_address
from public.negotiations
where coalesce(full_address, '') <> ''
on conflict (negotiation_id) do nothing;

alter table public.negotiations
  drop column if exists full_address;

alter table public.negotiation_private_addresses enable row level security;

drop policy if exists "Contratante gerencia endereço privado da negociação" on public.negotiation_private_addresses;
create policy "Contratante gerencia endereço privado da negociação"
  on public.negotiation_private_addresses
  for all
  to authenticated
  using (
    exists (
      select 1 from public.negotiations n
      where n.id = negotiation_id
        and (
          n.contractor_id = auth.uid()
          or (n.executor_id = auth.uid() and n.status = 'pago_em_custodia')
        )
    )
  )
  with check (
    exists (
      select 1 from public.negotiations n
      where n.id = negotiation_id
        and n.contractor_id = auth.uid()
    )
  );

-- 3. Restringir leitura pública (remover acesso anon)
drop policy if exists "Perfis visíveis na vitrine" on public.profiles;
create policy "Perfis visíveis apenas para usuários autenticados"
  on public.profiles for select to authenticated using (true);

drop policy if exists "Certificados visíveis na vitrine" on public.profile_certificates;
create policy "Certificados visíveis apenas para usuários autenticados"
  on public.profile_certificates for select to authenticated using (true);

drop policy if exists "Portfólio visível na vitrine" on public.portfolio_items;
create policy "Portfólio visível apenas para usuários autenticados"
  on public.portfolio_items for select to authenticated using (true);

drop policy if exists "Avaliações respeitam regra cega" on public.reviews;
create policy "Avaliações respeitam regra cega (apenas autenticados)"
  on public.reviews for select to authenticated
  using (is_public = true or reveal_at <= now() or auth.uid() = author_id);

-- Reforçar política de insert de reviews (impedir forjar target_id ou role_evaluated)
drop policy if exists "Participante avalia OS concluída" on public.reviews;
create policy "Participante avalia OS concluída com integridade"
  on public.reviews for insert to authenticated
  with check (
    auth.uid() = author_id
    and is_public = false
    and exists (
      select 1 from public.service_orders o
      where o.id = order_id
        and o.status = 'concluido'
        and (
          (o.contractor_id = auth.uid() and target_id = o.executor_id and role_evaluated = 'executor')
          or
          (o.executor_id = auth.uid() and target_id = o.contractor_id and role_evaluated = 'contratante')
        )
    )
  );

-- 4. Triggers anti-adulteração (impedir escalação de selos verificados ou status financeiros via frontend)
create or replace function public.enforce_profile_invariants()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if current_setting('role', true) <> 'service_role' then
    if tg_op = 'INSERT' then
      new.document_verified := false;
    elsif tg_op = 'UPDATE' then
      new.document_verified := old.document_verified;
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_profile_invariants() from public, anon, authenticated;
drop trigger if exists trg_enforce_profile_invariants on public.profiles;
create trigger trg_enforce_profile_invariants
before insert or update on public.profiles
for each row execute function public.enforce_profile_invariants();

create or replace function public.enforce_certificate_invariants()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if current_setting('role', true) <> 'service_role' then
    if tg_op = 'INSERT' then
      new.verified := false;
    elsif tg_op = 'UPDATE' then
      new.verified := old.verified;
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_certificate_invariants() from public, anon, authenticated;
drop trigger if exists trg_enforce_certificate_invariants on public.profile_certificates;
create trigger trg_enforce_certificate_invariants
before insert or update on public.profile_certificates
for each row execute function public.enforce_certificate_invariants();

create or replace function public.enforce_portfolio_invariants()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_valid_order boolean := false;
begin
  if current_setting('role', true) <> 'service_role' then
    if new.order_id is not null then
      select exists (
        select 1 from public.service_orders o
        where o.id = new.order_id
          and o.executor_id = auth.uid()
      ) into v_valid_order;
    end if;
    new.verified_on_platform := v_valid_order;
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_portfolio_invariants() from public, anon, authenticated;
drop trigger if exists trg_enforce_portfolio_invariants on public.portfolio_items;
create trigger trg_enforce_portfolio_invariants
before insert or update on public.portfolio_items
for each row execute function public.enforce_portfolio_invariants();

create or replace function public.guard_negotiation_updates()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if current_setting('role', true) <> 'service_role'
     and coalesce(current_setting('app.trusted_rpc', true), '') <> 'true' then
    if new.contractor_id <> old.contractor_id
       or new.executor_id <> old.executor_id
       or new.os_code <> old.os_code then
      raise exception 'Campos imutáveis da negociação não podem ser alterados';
    end if;
    if new.status = 'pago_em_custodia' and old.status <> 'pago_em_custodia' then
      raise exception 'Status de custódia só pode ser alterado pelo fluxo seguro de pagamento';
    end if;
    if old.status = 'pago_em_custodia' then
      raise exception 'Negociação já paga em custódia não pode ser modificada';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.guard_negotiation_updates() from public, anon, authenticated;
drop trigger if exists trg_guard_negotiation_updates on public.negotiations;
create trigger trg_guard_negotiation_updates
before update on public.negotiations
for each row execute function public.guard_negotiation_updates();

create or replace function public.guard_order_updates()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if current_setting('role', true) <> 'service_role'
     and coalesce(current_setting('app.trusted_rpc', true), '') <> 'true' then
    if new.contractor_id <> old.contractor_id
       or new.executor_id <> old.executor_id
       or new.os_code <> old.os_code
       or new.daily_rate <> old.daily_rate
       or new.contractor_fee <> old.contractor_fee
       or new.executor_fee <> old.executor_fee
       or new.contractor_total <> old.contractor_total
       or new.executor_net <> old.executor_net
       or new.paid_with <> old.paid_with
       or coalesce(new.asaas_payment_id, '') <> coalesce(old.asaas_payment_id, '') then
      raise exception 'Valores financeiros e partes da OS são imutáveis';
    end if;
    if new.status = 'concluido' and old.status <> 'concluido' then
      raise exception 'Liberação de conclusão deve ocorrer pela função segura de pagamento';
    end if;
    if old.status = 'concluido' then
      raise exception 'OS concluída não pode ser alterada';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.guard_order_updates() from public, anon, authenticated;
drop trigger if exists trg_guard_order_updates on public.service_orders;
create trigger trg_guard_order_updates
before update on public.service_orders
for each row execute function public.guard_order_updates();

-- 5. Atualizar RPCs seguras para sinalizar app.trusted_rpc e ler endereço privado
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

  if p_paid_with not in ('pix', 'carteira', 'cartao') then
    raise exception 'Forma de pagamento inválida';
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

  perform set_config('app.trusted_rpc', 'true', true);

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

-- 6. Limitar tamanho e MIME types nos buckets de Storage
update storage.buckets
set file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'portfolio';

update storage.buckets
set file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
where id in ('certificates', 'kyc_docs');

drop policy if exists "Leitura pública das fotos de portfólio" on storage.objects;
create policy "Fotos de portfólio visíveis para usuários autenticados"
  on storage.objects for select to authenticated
  using (bucket_id = 'portfolio');

drop policy if exists "Usuário remove próprios arquivos no storage" on storage.objects;
create policy "Usuário remove próprios arquivos no storage"
  on storage.objects for delete to authenticated
  using (
    bucket_id in ('portfolio', 'certificates', 'kyc_docs')
    and auth.uid()::text = (storage.foldername(name))[1]
  );
