-- Pagamento do pedido confirmado. A entrada é um valor menor. Devolução é centavos negativos.
-- O total depois do desconto não pode ficar abaixo da soma dos pagamentos.

create table public.payments (
  id bigint generated always as identity primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  order_id bigint not null references public.orders (id) on delete cascade,
  method text not null,
  amount_cents bigint not null,
  created_at timestamptz not null default now(),
  constraint payments_method_known check (method in ('pix', 'cash', 'card')),
  constraint payments_amount_nonzero check (amount_cents <> 0)
);

comment on table public.payments is
  'Pagamento do pedido confirmado, em centavos. Pix, dinheiro ou cartão. Vários por pedido. Negativo é devolução.';
comment on column public.payments.method is 'pix, cash ou card.';
comment on column public.payments.amount_cents is
  'Centavos. Positivo é o que entrou. Negativo é devolução e aumenta o saldo.';

create index payments_order_id_idx on public.payments (order_id, id);
create index payments_owner_id_idx on public.payments (owner_id);

revoke all on table public.payments from public, anon, authenticated;
grant select, insert on table public.payments to authenticated;

revoke all on sequence public.payments_id_seq from public, anon, authenticated;
grant usage, select on sequence public.payments_id_seq to authenticated;

alter table public.payments enable row level security;

create policy payments_select_own
  on public.payments
  for select
  to authenticated
  using ((select auth.uid()) = owner_id);

create policy payments_insert_own
  on public.payments
  for insert
  to authenticated
  with check (
    (select auth.uid()) = owner_id
    and exists (
      select 1
      from public.orders
      where orders.id = order_id
        and orders.owner_id = (select auth.uid())
        and orders.status = 'confirmed'
    )
  );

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
  v_paid bigint := 0;
  v_discount bigint := 0;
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
    v_discount := p_discount_cents;
  elsif p_discount_kind = 'percent' then
    if p_discount_bps is null or p_discount_cents is not null then
      raise exception 'Use um desconto só, em reais ou em porcentagem.';
    end if;
    if p_discount_bps < 0 or p_discount_bps > 10000 then
      raise exception 'O desconto não pode passar da soma das linhas.';
    end if;
    -- Mesmo arredondamento do domínio: meio centavo sobe, uma vez.
    v_discount := (v_sum * p_discount_bps + 5000) / 10000;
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

    select coalesce(sum(amount_cents), 0)
    into v_paid
    from public.payments
    where order_id = v_id
      and owner_id = v_owner;

    if v_sum - v_discount < v_paid then
      raise exception 'O total não pode ficar menor do que já foi pago.';
    end if;

    if exists (
      select 1
      from public.order_items as existing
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

  delete from public.order_items
  where order_id = v_id
    and owner_id = v_owner
    and sent_to_queue = false
    and taken_from_shelf = false;

  update public.order_items
  set position = position + 1000
  where order_id = v_id
    and owner_id = v_owner;

  for v_index in 0 .. jsonb_array_length(p_lines) - 1 loop
    v_line := p_lines -> v_index;
    v_line_id := nullif(v_line ->> 'id', '')::bigint;

    if v_line_id is not null and exists (
      select 1
      from public.order_items
      where id = v_line_id
        and order_id = v_id
        and owner_id = v_owner
        and (sent_to_queue or taken_from_shelf)
    ) then
      update public.order_items
      set position = v_index,
          unit_price_cents = (v_line ->> 'unitPriceCents')::bigint
      where id = v_line_id
        and order_id = v_id
        and owner_id = v_owner;
    else
      insert into public.order_items (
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
