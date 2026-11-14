-- Entregue trava preço, linhas e cancelamento, sem mexer no estoque.
-- Cancelar antes disso devolve à prateleira o que saiu dela ou já estava pronto.
-- Filamento, embalagem e pagamento não voltam. Devolução de dinheiro é pagamento negativo.

alter table public.orders drop constraint orders_status_known;
alter table public.orders
  add constraint orders_status_known
  check (status in ('draft', 'confirmed', 'ready', 'canceled', 'delivered'));

alter table public.orders drop constraint orders_confirmed_stamp;
alter table public.orders
  add constraint orders_confirmed_stamp check (
    (status = 'draft' and confirmed_at is null)
    or (status in ('confirmed', 'ready', 'canceled', 'delivered') and confirmed_at is not null)
  );

comment on column public.orders.status is
  'draft rascunho, confirmed confirmado, ready pronto, canceled cancelado, delivered entregue.';

alter table public.order_items
  add column canceled boolean not null default false;

comment on column public.order_items.canceled is
  'Verdadeiro depois do cancelamento da linha. A peça da prateleira ou pronta volta ao saldo. Filamento e pagamento não voltam.';

grant select, insert, update, delete on table public.order_items to authenticated;
grant select, insert, update on table public.orders to authenticated;

create or replace function public.orders_keep_delivered()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if old.status = 'delivered' and (
    new.status is distinct from old.status
    or new.discount_kind is distinct from old.discount_kind
    or new.discount_cents is distinct from old.discount_cents
    or new.discount_bps is distinct from old.discount_bps
    or new.customer_id is distinct from old.customer_id
  ) then
    raise exception 'Esse pedido já foi entregue.';
  end if;

  return new;
end;
$$;

create trigger orders_keep_delivered
  before update on public.orders
  for each row
  execute function public.orders_keep_delivered();

create or replace function public.order_items_keep_closed()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_status text;
  v_order_id bigint;
begin
  if tg_op = 'DELETE' then
    v_order_id := old.order_id;
  else
    v_order_id := new.order_id;
  end if;

  select status
  into v_status
  from public.orders
  where id = v_order_id;

  if v_status = 'delivered' then
    raise exception 'Esse pedido já foi entregue.';
  end if;

  if tg_op = 'DELETE' and old.canceled then
    raise exception 'Essa linha já foi cancelada.';
  end if;

  if tg_op = 'UPDATE' and old.canceled and (
    new.canceled is distinct from old.canceled
    or new.sent_to_queue is distinct from old.sent_to_queue
    or new.taken_from_shelf is distinct from old.taken_from_shelf
    or new.production_status is distinct from old.production_status
    or new.stock_posted is distinct from old.stock_posted
    or new.printer_id is distinct from old.printer_id
    or new.product_id is distinct from old.product_id
    or new.quantity is distinct from old.quantity
  ) then
    raise exception 'Essa linha já foi cancelada.';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;

  return new;
end;
$$;

create trigger order_items_keep_closed
  before insert or update or delete on public.order_items
  for each row
  execute function public.order_items_keep_closed();

create or replace function public.deliver_order(p_order_id bigint)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_status text;
begin
  if v_owner is null then
    raise exception 'Entre de novo para salvar o pedido.';
  end if;

  select status
  into v_status
  from public.orders
  where id = p_order_id
    and owner_id = v_owner
  for update;

  if v_status is null then
    raise exception 'Não foi possível entregar o pedido.';
  end if;

  if v_status = 'delivered' then
    raise exception 'Esse pedido já foi entregue.';
  end if;

  if v_status = 'draft' then
    raise exception 'Confirme o pedido antes de entregar.';
  end if;

  if v_status = 'canceled' then
    raise exception 'Esse pedido já foi cancelado.';
  end if;

  if v_status not in ('confirmed', 'ready') then
    raise exception 'Não foi possível entregar o pedido.';
  end if;

  update public.orders
  set status = 'delivered'
  where id = p_order_id
    and owner_id = v_owner;

  return jsonb_build_object('orderId', p_order_id, 'status', 'delivered');
end;
$$;

create or replace function public.cancel_order_item(
  p_order_id bigint,
  p_line_id bigint
) returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_status text;
  v_product_id bigint;
  v_quantity integer;
  v_taken boolean;
  v_production text;
  v_canceled boolean;
  v_availability text;
  v_shelf integer;
  v_active bigint;
  v_open bigint;
begin
  if v_owner is null then
    raise exception 'Entre de novo para salvar o pedido.';
  end if;

  select status
  into v_status
  from public.orders
  where id = p_order_id
    and owner_id = v_owner
  for update;

  if v_status is null then
    raise exception 'Não foi possível cancelar a linha.';
  end if;

  if v_status = 'delivered' then
    raise exception 'Esse pedido já foi entregue.';
  end if;

  if v_status = 'draft' then
    raise exception 'Confirme o pedido antes de cancelar.';
  end if;

  if v_status = 'canceled' then
    raise exception 'Esse pedido já foi cancelado.';
  end if;

  if v_status not in ('confirmed', 'ready') then
    raise exception 'Não foi possível cancelar a linha.';
  end if;

  select product_id, quantity, taken_from_shelf, production_status, canceled
  into v_product_id, v_quantity, v_taken, v_production, v_canceled
  from public.order_items
  where id = p_line_id
    and order_id = p_order_id
    and owner_id = v_owner
  for update;

  if v_product_id is null then
    raise exception 'Essa linha não está no pedido.';
  end if;

  if v_canceled then
    raise exception 'Essa linha já foi cancelada.';
  end if;

  if v_taken or v_production = 'ready' then
    select availability
    into v_availability
    from public.products
    where id = v_product_id
      and owner_id = v_owner;

    if v_availability is distinct from 'for_sale' then
      raise exception 'Produto sob encomenda não tem prateleira.';
    end if;

    insert into public.shelf_stock (product_id, owner_id, quantity)
    values (v_product_id, v_owner, 0)
    on conflict (product_id) do nothing;

    select quantity
    into v_shelf
    from public.shelf_stock
    where product_id = v_product_id
      and owner_id = v_owner
    for update;

    update public.shelf_stock
    set quantity = v_shelf + v_quantity
    where product_id = v_product_id
      and owner_id = v_owner;
  end if;

  update public.order_items
  set canceled = true
  where id = p_line_id
    and order_id = p_order_id
    and owner_id = v_owner;

  select count(*)
  into v_active
  from public.order_items
  where order_id = p_order_id
    and owner_id = v_owner
    and canceled = false;

  if v_active = 0 then
    v_status := 'canceled';
  else
    select count(*)
    into v_open
    from public.order_items
    where order_id = p_order_id
      and owner_id = v_owner
      and canceled = false
      and taken_from_shelf = false
      and production_status is distinct from 'ready';

    if v_open = 0 then
      v_status := 'ready';
    else
      v_status := 'confirmed';
    end if;
  end if;

  update public.orders
  set status = v_status
  where id = p_order_id
    and owner_id = v_owner;

  return jsonb_build_object(
    'orderId', p_order_id,
    'lineId', p_line_id,
    'status', v_status,
    'canceled', true
  );
end;
$$;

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
      and owner_id = v_owner;

    if v_id is null then
      raise exception 'Não foi possível salvar o pedido.';
    end if;

    if v_status = 'delivered' then
      raise exception 'Esse pedido já foi entregue.';
    end if;

    if v_status = 'canceled' then
      raise exception 'Esse pedido já foi cancelado.';
    end if;

    if v_status not in ('draft', 'confirmed', 'ready') then
      raise exception 'Não foi possível salvar o pedido.';
    end if;

    if to_regclass('public.payments') is not null then
      select coalesce(sum(amount_cents), 0)
      into v_paid
      from public.payments
      where order_id = v_id
        and owner_id = v_owner;

      if v_sum - v_discount < v_paid then
        raise exception 'O total não pode ficar menor do que já foi pago.';
      end if;
    end if;

    if exists (
      select 1
      from public.order_items as existing
      where existing.order_id = v_id
        and existing.owner_id = v_owner
        and (existing.sent_to_queue or existing.taken_from_shelf or existing.canceled)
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

  if exists (
    select 1
    from jsonb_array_elements(p_lines) as line(element)
    join public.products as product
      on product.id = (element ->> 'productId')::bigint
     and product.owner_id = v_owner
    where product.archived_at is not null
      and not exists (
        select 1
        from public.order_items as existing
        where existing.order_id = v_id
          and existing.owner_id = v_owner
          and existing.id = nullif(element ->> 'id', '')::bigint
          and existing.product_id = product.id
      )
  ) then
    raise exception 'Esse produto está arquivado e fica fora da venda nova.';
  end if;

  delete from public.order_items
  where order_id = v_id
    and owner_id = v_owner
    and sent_to_queue = false
    and taken_from_shelf = false
    and canceled = false;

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
        and (sent_to_queue or taken_from_shelf or canceled)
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

drop policy payments_insert_own on public.payments;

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
        and orders.status in ('confirmed', 'ready', 'delivered', 'canceled')
    )
  );

revoke all on function public.orders_keep_delivered() from public, anon;
revoke all on function public.order_items_keep_closed() from public, anon;
revoke all on function public.deliver_order(bigint) from public, anon, authenticated;
revoke all on function public.cancel_order_item(bigint, bigint) from public, anon, authenticated;
revoke all on function public.save_order(bigint, bigint, text, text, smallint, smallint, text, bigint, integer, jsonb) from public, anon, authenticated;

grant execute on function public.orders_keep_delivered() to authenticated;
grant execute on function public.order_items_keep_closed() to authenticated;
grant execute on function public.deliver_order(bigint) to authenticated;
grant execute on function public.cancel_order_item(bigint, bigint) to authenticated;
grant execute on function public.save_order(bigint, bigint, text, text, smallint, smallint, text, bigint, integer, jsonb) to authenticated;
