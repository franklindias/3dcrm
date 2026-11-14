-- Orçamento opcional. Aceitar cria o pedido já confirmado, sem prateleira e sem fila.
-- Não há vencimento automático. Aceito ou recusado fica como foi enviado.

create table public.quotes (
  id bigint generated always as identity primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  customer_id bigint not null references public.customers (id),
  status text not null default 'waiting',
  discount_kind text not null,
  discount_cents bigint,
  discount_bps integer,
  sent_at timestamptz not null default now(),
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  constraint quotes_status_known check (status in ('waiting', 'accepted', 'rejected')),
  constraint quotes_discount_kind_known check (discount_kind in ('reais', 'percent')),
  constraint quotes_one_discount check (
    (
      discount_kind = 'reais'
      and discount_cents is not null
      and discount_cents >= 0
      and discount_bps is null
    )
    or (
      discount_kind = 'percent'
      and discount_bps is not null
      and discount_bps between 0 and 10000
      and discount_cents is null
    )
  ),
  constraint quotes_decision check (
    (status = 'waiting' and decided_at is null)
    or (status in ('accepted', 'rejected') and decided_at is not null)
  )
);

comment on table public.quotes is
  'Proposta enviada ao cliente. Aguardando pode mudar. Aceito ou recusado fica como foi enviado. Não reserva peça e não vence sozinho.';
comment on column public.quotes.discount_cents is 'Desconto em centavos quando o tipo é reais.';
comment on column public.quotes.discount_bps is
  'Desconto em pontos-base quando o tipo é porcentagem. 10000 = 100%.';
comment on column public.quotes.sent_at is 'Quando a proposta foi enviada. Não há data de vencimento.';
comment on column public.quotes.decided_at is 'Quando o cliente aceitou ou recusou. Aguardando fica nulo.';

create index quotes_owner_id_idx on public.quotes (owner_id, created_at desc);
create index quotes_customer_id_idx on public.quotes (customer_id);

create table public.quote_items (
  id bigint generated always as identity primary key,
  quote_id bigint not null references public.quotes (id) on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  product_id bigint not null references public.products (id),
  position integer not null,
  quantity integer not null,
  unit_price_cents bigint not null,
  constraint quote_items_position_nonnegative check (position >= 0),
  constraint quote_items_quantity_positive check (quantity > 0),
  constraint quote_items_price_nonnegative check (unit_price_cents >= 0),
  constraint quote_items_quote_position unique (quote_id, position)
);

comment on table public.quote_items is
  'Linha do orçamento. Preço proposto em centavos. Não baixa a prateleira e não entra na fila.';
comment on column public.quote_items.unit_price_cents is 'Preço proposto da unidade, em centavos.';

create index quote_items_quote_id_idx on public.quote_items (quote_id);
create index quote_items_owner_id_idx on public.quote_items (owner_id);
create index quote_items_product_id_idx on public.quote_items (product_id);

alter table public.orders
  add column quote_id bigint unique references public.quotes (id);

comment on column public.orders.quote_id is
  'Orçamento que originou a venda. Nulo quando a venda não teve orçamento.';

revoke all on table public.quotes from anon, authenticated;
revoke all on table public.quote_items from anon, authenticated;

grant select, insert, update on table public.quotes to authenticated;
grant select, insert, update, delete on table public.quote_items to authenticated;

revoke all on sequence public.quotes_id_seq from anon, authenticated;
revoke all on sequence public.quote_items_id_seq from anon, authenticated;
grant usage, select on sequence public.quotes_id_seq to authenticated;
grant usage, select on sequence public.quote_items_id_seq to authenticated;

alter table public.quotes enable row level security;
alter table public.quote_items enable row level security;

create policy quotes_select_own
  on public.quotes
  for select
  to authenticated
  using ((select auth.uid()) = owner_id);

create policy quotes_insert_own
  on public.quotes
  for insert
  to authenticated
  with check ((select auth.uid()) = owner_id);

create policy quotes_update_own
  on public.quotes
  for update
  to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy quote_items_select_own
  on public.quote_items
  for select
  to authenticated
  using ((select auth.uid()) = owner_id);

create policy quote_items_insert_own
  on public.quote_items
  for insert
  to authenticated
  with check ((select auth.uid()) = owner_id);

create policy quote_items_update_own
  on public.quote_items
  for update
  to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy quote_items_delete_own
  on public.quote_items
  for delete
  to authenticated
  using ((select auth.uid()) = owner_id);

create or replace function public.quotes_lock_decided()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op is null then
    raise exception 'Não foi possível salvar o orçamento.';
  end if;

  if new.owner_id is distinct from old.owner_id or new.customer_id is distinct from old.customer_id then
    raise exception 'Não foi possível salvar o orçamento.';
  end if;

  if old.status <> 'waiting' then
    raise exception 'Esse orçamento já foi aceito ou recusado.';
  end if;

  if new.status = 'waiting' then
    if new.decided_at is not null then
      raise exception 'Não foi possível salvar o orçamento.';
    end if;
    return new;
  end if;

  if new.status = 'accepted' then
    if not exists (
      select 1
      from public.orders
      where quote_id = new.id
        and owner_id = new.owner_id
        and status = 'confirmed'
    ) then
      raise exception 'Não foi possível aceitar o orçamento.';
    end if;
    if new.decided_at is null then
      raise exception 'Não foi possível aceitar o orçamento.';
    end if;
    return new;
  end if;

  if new.status = 'rejected' then
    if new.discount_kind is distinct from old.discount_kind
      or new.discount_cents is distinct from old.discount_cents
      or new.discount_bps is distinct from old.discount_bps
      or new.decided_at is null
    then
      raise exception 'Esse orçamento já foi aceito ou recusado.';
    end if;
    return new;
  end if;

  raise exception 'Não foi possível salvar o orçamento.';
end;
$$;

create trigger quotes_lock_decided
  before update on public.quotes
  for each row
  execute function public.quotes_lock_decided();

create or replace function public.quote_items_lock_decided()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_status text;
begin
  if tg_op is null then
    raise exception 'Não foi possível salvar o orçamento.';
  end if;

  select status
  into v_status
  from public.quotes
  where id = coalesce(new.quote_id, old.quote_id);

  if v_status is distinct from 'waiting' then
    raise exception 'Esse orçamento já foi aceito ou recusado.';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger quote_items_lock_decided
  before insert or update or delete on public.quote_items
  for each row
  execute function public.quote_items_lock_decided();

create or replace function public.save_quote(
  p_quote_id bigint,
  p_customer_id bigint,
  p_customer_name text,
  p_customer_phone text,
  p_birthday_day smallint,
  p_birthday_month smallint,
  p_discount_kind text,
  p_discount_cents bigint,
  p_discount_bps integer,
  p_lines jsonb,
  p_accept boolean
) returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_id bigint;
  v_customer_id bigint;
  v_status text;
  v_order_id bigint;
  v_sum bigint := 0;
  v_index integer;
  v_line jsonb;
begin
  if v_owner is null then
    raise exception 'Entre de novo para salvar o pedido.';
  end if;

  if p_lines is null or jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) < 1 then
    raise exception 'Inclua ao menos uma linha.';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_lines) as line(element)
    where (element ->> 'quantity') !~ '^[1-9][0-9]*$'
  ) then
    raise exception 'Informe a quantidade da linha.';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_lines) as line(element)
    where (element ->> 'unitPriceCents') !~ '^[0-9]+$'
  ) then
    raise exception 'Informe o preço da linha.';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_lines) as line(element)
    where not exists (
      select 1
      from public.products
      where id = (element ->> 'productId')::bigint
        and owner_id = v_owner
    )
  ) then
    raise exception 'Escolha um produto da loja.';
  end if;

  select coalesce(sum((element ->> 'quantity')::bigint * (element ->> 'unitPriceCents')::bigint), 0)
  into v_sum
  from jsonb_array_elements(p_lines) as line(element);

  if p_discount_kind = 'reais' then
    if p_discount_cents is null or p_discount_bps is not null then
      raise exception 'Use um desconto só, em reais ou em porcentagem.';
    end if;
    if p_discount_cents > v_sum then
      raise exception 'O desconto não pode passar da soma das linhas.';
    end if;
  elsif p_discount_kind = 'percent' then
    if p_discount_bps is null or p_discount_cents is not null then
      raise exception 'Use um desconto só, em reais ou em porcentagem.';
    end if;
    if p_discount_bps < 0 or p_discount_bps > 10000 then
      raise exception 'O desconto não pode passar da soma das linhas.';
    end if;
  else
    raise exception 'Use um desconto só, em reais ou em porcentagem.';
  end if;

  if p_quote_id is null then
    if p_customer_name is not null then
      insert into public.customers (owner_id, name, phone, birthday_day, birthday_month)
      values (
        v_owner,
        btrim(p_customer_name),
        btrim(p_customer_phone),
        p_birthday_day,
        p_birthday_month
      )
      returning id into v_customer_id;
    elsif p_customer_id is not null then
      select id
      into v_customer_id
      from public.customers
      where id = p_customer_id
        and owner_id = v_owner
        and archived_at is null;
      if v_customer_id is null then
        raise exception 'Cadastre o cliente antes de gravar a venda.';
      end if;
    else
      raise exception 'Cadastre o cliente antes de gravar a venda.';
    end if;

    insert into public.quotes (
      owner_id,
      customer_id,
      status,
      discount_kind,
      discount_cents,
      discount_bps
    ) values (
      v_owner,
      v_customer_id,
      'waiting',
      p_discount_kind,
      p_discount_cents,
      p_discount_bps
    )
    returning id into v_id;
  else
    select id, customer_id, status
    into v_id, v_customer_id, v_status
    from public.quotes
    where id = p_quote_id
      and owner_id = v_owner
    for update;

    if v_id is null then
      raise exception 'Não foi possível salvar o orçamento.';
    end if;
    if v_status <> 'waiting' then
      raise exception 'Esse orçamento já foi aceito ou recusado.';
    end if;

    update public.quotes
    set discount_kind = p_discount_kind,
        discount_cents = p_discount_cents,
        discount_bps = p_discount_bps
    where id = v_id
      and owner_id = v_owner;

    delete from public.quote_items
    where quote_id = v_id
      and owner_id = v_owner;
  end if;

  for v_index in 0 .. jsonb_array_length(p_lines) - 1 loop
    v_line := p_lines -> v_index;
    insert into public.quote_items (
      quote_id,
      owner_id,
      product_id,
      position,
      quantity,
      unit_price_cents
    ) values (
      v_id,
      v_owner,
      (v_line ->> 'productId')::bigint,
      v_index,
      (v_line ->> 'quantity')::integer,
      (v_line ->> 'unitPriceCents')::bigint
    );
  end loop;

  if p_accept then
    insert into public.orders (
      owner_id,
      customer_id,
      status,
      discount_kind,
      discount_cents,
      discount_bps,
      confirmed_at,
      quote_id
    ) values (
      v_owner,
      v_customer_id,
      'confirmed',
      p_discount_kind,
      p_discount_cents,
      p_discount_bps,
      now(),
      v_id
    )
    returning id into v_order_id;

    insert into public.order_items (
      order_id,
      owner_id,
      product_id,
      position,
      quantity,
      unit_price_cents,
      sent_to_queue,
      taken_from_shelf
    )
    select
      v_order_id,
      v_owner,
      product_id,
      position,
      quantity,
      unit_price_cents,
      false,
      false
    from public.quote_items
    where quote_id = v_id
      and owner_id = v_owner
    order by position;

    update public.quotes
    set status = 'accepted',
        decided_at = now()
    where id = v_id
      and owner_id = v_owner
      and status = 'waiting';

    if not found then
      raise exception 'Não foi possível aceitar o orçamento.';
    end if;
  end if;

  return jsonb_build_object(
    'quoteId', v_id,
    'customerId', v_customer_id,
    'orderId', v_order_id
  );
end;
$$;

create or replace function public.reject_quote(p_quote_id bigint) returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_id bigint;
  v_customer_id bigint;
  v_status text;
begin
  if v_owner is null then
    raise exception 'Entre de novo para salvar o pedido.';
  end if;

  select id, customer_id, status
  into v_id, v_customer_id, v_status
  from public.quotes
  where id = p_quote_id
    and owner_id = v_owner
  for update;

  if v_id is null then
    raise exception 'Não foi possível recusar o orçamento.';
  end if;
  if v_status <> 'waiting' then
    raise exception 'Esse orçamento já foi aceito ou recusado.';
  end if;

  update public.quotes
  set status = 'rejected',
      decided_at = now()
  where id = v_id
    and owner_id = v_owner
    and status = 'waiting';

  return jsonb_build_object('quoteId', v_id, 'customerId', v_customer_id);
end;
$$;

revoke all on function public.quotes_lock_decided() from public, anon, authenticated;
grant execute on function public.quotes_lock_decided() to authenticated;

revoke all on function public.quote_items_lock_decided() from public, anon, authenticated;
grant execute on function public.quote_items_lock_decided() to authenticated;

revoke all on function public.save_quote(bigint, bigint, text, text, smallint, smallint, text, bigint, integer, jsonb, boolean) from public, anon, authenticated;
grant execute on function public.save_quote(bigint, bigint, text, text, smallint, smallint, text, bigint, integer, jsonb, boolean) to authenticated;

revoke all on function public.reject_quote(bigint) from public, anon, authenticated;
grant execute on function public.reject_quote(bigint) to authenticated;
