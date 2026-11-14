-- Pedido: rascunho com cliente, linhas e um desconto. Confirmar não cria pagamento, fila nem prateleira.

create table public.orders (
  id bigint generated always as identity primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  customer_id bigint not null references public.customers (id),
  status text not null default 'draft',
  discount_kind text not null,
  discount_cents bigint,
  discount_bps integer,
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint orders_status_known check (status in ('draft', 'confirmed', 'canceled')),
  constraint orders_discount_kind_known check (discount_kind in ('reais', 'percent')),
  constraint orders_one_discount check (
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
  constraint orders_confirmed_stamp check (
    (status = 'draft' and confirmed_at is null)
    or (status in ('confirmed', 'canceled') and confirmed_at is not null)
  )
);

comment on table public.orders is
  'Venda da loja. Nasce rascunho. O desconto é um só, em centavos ou em pontos-base (10000 = 100%).';
comment on column public.orders.discount_cents is 'Desconto em centavos quando o tipo é reais.';
comment on column public.orders.discount_bps is
  'Desconto em pontos-base quando o tipo é porcentagem. 10000 = 100%. Os centavos saem do módulo de domínio, uma vez.';
comment on column public.orders.confirmed_at is 'Data da confirmação. Rascunho fica nulo e não conta como venda.';

create index orders_owner_id_idx on public.orders (owner_id, created_at desc);
create index orders_customer_confirmed_idx on public.orders (customer_id, confirmed_at desc);

create table public.order_lines (
  id bigint generated always as identity primary key,
  order_id bigint not null references public.orders (id) on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  product_id bigint not null references public.products (id),
  position integer not null,
  quantity integer not null,
  unit_price_cents bigint not null,
  sent_to_queue boolean not null default false,
  taken_from_shelf boolean not null default false,
  constraint order_lines_position_nonnegative check (position >= 0),
  constraint order_lines_quantity_positive check (quantity > 0),
  constraint order_lines_price_nonnegative check (unit_price_cents >= 0),
  constraint order_lines_order_position unique (order_id, position)
);

comment on table public.order_lines is
  'Linha do pedido. Preço cobrado em centavos, já ajustado. Envio e prateleira começam desligados.';
comment on column public.order_lines.unit_price_cents is 'Preço cobrado da unidade, já ajustado, em centavos.';
comment on column public.order_lines.sent_to_queue is 'Verdadeiro depois que a linha entra na fila. Este pedido não liga isso.';
comment on column public.order_lines.taken_from_shelf is 'Verdadeiro depois que a linha sai da prateleira. Este pedido não liga isso.';

create index order_lines_order_id_idx on public.order_lines (order_id);
create index order_lines_owner_id_idx on public.order_lines (owner_id);
create index order_lines_product_id_idx on public.order_lines (product_id);

revoke all on table public.orders from anon, authenticated;
revoke all on table public.order_lines from anon, authenticated;

grant select, insert, update on table public.orders to authenticated;
grant select, insert, update, delete on table public.order_lines to authenticated;

revoke all on sequence public.orders_id_seq from anon, authenticated;
revoke all on sequence public.order_lines_id_seq from anon, authenticated;
grant usage, select on sequence public.orders_id_seq to authenticated;
grant usage, select on sequence public.order_lines_id_seq to authenticated;

alter table public.orders enable row level security;
alter table public.order_lines enable row level security;

create policy orders_select_own
  on public.orders
  for select
  to authenticated
  using ((select auth.uid()) = owner_id);

create policy orders_insert_own
  on public.orders
  for insert
  to authenticated
  with check ((select auth.uid()) = owner_id);

create policy orders_update_own
  on public.orders
  for update
  to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy order_lines_select_own
  on public.order_lines
  for select
  to authenticated
  using ((select auth.uid()) = owner_id);

create policy order_lines_insert_own
  on public.order_lines
  for insert
  to authenticated
  with check ((select auth.uid()) = owner_id);

create policy order_lines_update_own
  on public.order_lines
  for update
  to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy order_lines_delete_own
  on public.order_lines
  for delete
  to authenticated
  using ((select auth.uid()) = owner_id);

create or replace function public.save_order(
  p_order_id bigint,
  p_customer_id bigint,
  p_customer_name text,
  p_customer_phone text,
  p_birthday_day smallint,
  p_birthday_month smallint,
  p_discount_kind text,
  p_discount_cents bigint,
  p_discount_bps integer,
  p_lines jsonb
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
  v_sum bigint := 0;
  v_index integer;
  v_line jsonb;
  v_line_id bigint;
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

  if p_order_id is null then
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

    insert into public.orders (
      owner_id,
      customer_id,
      status,
      discount_kind,
      discount_cents,
      discount_bps
    ) values (
      v_owner,
      v_customer_id,
      'draft',
      p_discount_kind,
      p_discount_cents,
      p_discount_bps
    )
    returning id into v_id;
  else
    select id, customer_id, status
    into v_id, v_customer_id, v_status
    from public.orders
    where id = p_order_id
      and owner_id = v_owner
      and status in ('draft', 'confirmed');

    if v_id is null then
      raise exception 'Não foi possível salvar o pedido.';
    end if;

    if exists (
      select 1
      from public.order_lines as existing
      where existing.order_id = v_id
        and existing.owner_id = v_owner
        and (existing.sent_to_queue or existing.taken_from_shelf)
        and not exists (
          select 1
          from jsonb_array_elements(p_lines) as line(element)
          where (element ->> 'id') is not null
            and (element ->> 'id')::bigint = existing.id
            and (element ->> 'productId')::bigint = existing.product_id
            and (element ->> 'quantity')::integer = existing.quantity
        )
    ) then
      raise exception 'Essa linha já foi enviada ou saiu da prateleira.';
    end if;

    update public.orders
    set discount_kind = p_discount_kind,
        discount_cents = p_discount_cents,
        discount_bps = p_discount_bps
    where id = v_id
      and owner_id = v_owner;
  end if;

  delete from public.order_lines
  where order_id = v_id
    and owner_id = v_owner
    and sent_to_queue = false
    and taken_from_shelf = false;

  update public.order_lines
  set position = position + 1000
  where order_id = v_id
    and owner_id = v_owner;

  for v_index in 0 .. jsonb_array_length(p_lines) - 1 loop
    v_line := p_lines -> v_index;
    v_line_id := nullif(v_line ->> 'id', '')::bigint;

    if v_line_id is not null and exists (
      select 1
      from public.order_lines
      where id = v_line_id
        and order_id = v_id
        and owner_id = v_owner
        and (sent_to_queue or taken_from_shelf)
    ) then
      update public.order_lines
      set position = v_index,
          unit_price_cents = (v_line ->> 'unitPriceCents')::bigint
      where id = v_line_id
        and order_id = v_id
        and owner_id = v_owner;
    else
      insert into public.order_lines (
        order_id,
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
    end if;
  end loop;

  return jsonb_build_object('orderId', v_id, 'customerId', v_customer_id);
end;
$$;

create or replace function public.confirm_order(p_order_id bigint) returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_id bigint;
  v_customer_id bigint;
  v_confirmed timestamptz;
begin
  if v_owner is null then
    raise exception 'Entre de novo para salvar o pedido.';
  end if;

  update public.orders
  set status = 'confirmed',
      confirmed_at = now()
  where id = p_order_id
    and owner_id = v_owner
    and status = 'draft'
  returning id, customer_id, confirmed_at
  into v_id, v_customer_id, v_confirmed;

  if v_id is null then
    raise exception 'Não foi possível confirmar o pedido.';
  end if;

  return jsonb_build_object(
    'orderId', v_id,
    'customerId', v_customer_id,
    'confirmedAt', v_confirmed
  );
end;
$$;

revoke all on function public.save_order(bigint, bigint, text, text, smallint, smallint, text, bigint, integer, jsonb) from public, anon, authenticated;
grant execute on function public.save_order(bigint, bigint, text, text, smallint, smallint, text, bigint, integer, jsonb) to authenticated;

revoke all on function public.confirm_order(bigint) from public, anon, authenticated;
grant execute on function public.confirm_order(bigint) to authenticated;
