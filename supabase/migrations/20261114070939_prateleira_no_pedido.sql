-- Prateleira: quantidade pronta de produto à venda, ajuste com motivo e baixa da linha.

alter table public.products
  add column archived_at timestamptz;

comment on column public.products.archived_at is
  'Preenchido quando o produto sai da venda nova. O pedido antigo conserva o nome e o preço.';

alter table public.orders drop constraint orders_status_known;
alter table public.orders
  add constraint orders_status_known check (status in ('draft', 'confirmed', 'ready', 'canceled'));

alter table public.orders drop constraint orders_confirmed_stamp;
alter table public.orders
  add constraint orders_confirmed_stamp check (
    (status = 'draft' and confirmed_at is null)
    or (status in ('confirmed', 'ready', 'canceled') and confirmed_at is not null)
  );

comment on column public.orders.status is
  'draft rascunho, confirmed confirmado, ready pronto, canceled cancelado.';

alter table public.order_items
  add column product_name text;

update public.order_items as item
set product_name = product.name
from public.products as product
where product.id = item.product_id
  and item.product_name is null;

alter table public.order_items
  alter column product_name set not null;

alter table public.order_items
  add constraint order_items_product_name_not_blank check (char_length(btrim(product_name)) between 1 and 120);

comment on column public.order_items.product_name is
  'Nome do produto no momento da linha. Arquivar o produto não troca este nome.';
comment on column public.order_items.taken_from_shelf is
  'Verdadeiro quando a linha foi atendida pelo estoque e não entrou na fila.';

create table public.shelf_stock (
  product_id bigint primary key references public.products (id) on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  quantity integer not null,
  constraint shelf_stock_quantity_nonnegative check (quantity >= 0)
);

comment on table public.shelf_stock is
  'Quantidade pronta para vender de um produto à venda. Sob encomenda não tem linha aqui.';

create table public.shelf_adjustments (
  id bigint generated always as identity primary key,
  product_id bigint not null references public.products (id) on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  quantity_delta integer not null,
  reason text not null,
  created_at timestamptz not null default now(),
  constraint shelf_adjustments_delta_nonzero check (quantity_delta <> 0),
  constraint shelf_adjustments_reason_not_blank check (char_length(btrim(reason)) between 1 and 280)
);

comment on table public.shelf_adjustments is
  'Ajuste da prateleira. Soma ou tira peças e guarda o motivo.';

create index shelf_adjustments_product_id_idx on public.shelf_adjustments (product_id);
create index shelf_adjustments_owner_id_idx on public.shelf_adjustments (owner_id);

alter table public.shelf_stock enable row level security;
alter table public.shelf_adjustments enable row level security;

create policy shelf_stock_select on public.shelf_stock
  for select to authenticated
  using ((select auth.uid()) = owner_id);

create policy shelf_stock_insert on public.shelf_stock
  for insert to authenticated
  with check ((select auth.uid()) = owner_id);

create policy shelf_stock_update on public.shelf_stock
  for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy shelf_stock_delete on public.shelf_stock
  for delete to authenticated
  using ((select auth.uid()) = owner_id);

create policy shelf_adjustments_select on public.shelf_adjustments
  for select to authenticated
  using ((select auth.uid()) = owner_id);

create policy shelf_adjustments_insert on public.shelf_adjustments
  for insert to authenticated
  with check ((select auth.uid()) = owner_id);

revoke all on table public.shelf_stock from public, anon, authenticated;
revoke all on table public.shelf_adjustments from public, anon, authenticated;

grant select, insert, update, delete on table public.shelf_stock to authenticated;
grant select, insert on table public.shelf_adjustments to authenticated;

revoke all on sequence public.shelf_adjustments_id_seq from public, anon, authenticated;
grant usage, select on sequence public.shelf_adjustments_id_seq to authenticated;

create or replace function public.order_item_keep_product_name()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_name text;
begin
  select name
  into v_name
  from public.products
  where id = new.product_id
    and owner_id = new.owner_id;

  if v_name is null then
    raise exception 'Escolha um produto da loja.';
  end if;

  new.product_name := v_name;
  return new;
end;
$$;

create trigger order_items_keep_product_name
  before insert on public.order_items
  for each row
  execute function public.order_item_keep_product_name();

create or replace function public.shelf_stock_only_for_sale()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_availability text;
begin
  select availability
  into v_availability
  from public.products
  where id = new.product_id
    and owner_id = new.owner_id;

  if v_availability is distinct from 'for_sale' then
    raise exception 'Produto sob encomenda não tem prateleira.';
  end if;

  return new;
end;
$$;

create trigger shelf_stock_only_for_sale
  before insert or update on public.shelf_stock
  for each row
  execute function public.shelf_stock_only_for_sale();

create or replace function public.adjust_shelf(
  p_product_id bigint,
  p_delta integer,
  p_reason text
) returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_availability text;
  v_archived timestamptz;
  v_quantity integer;
begin
  if v_owner is null then
    raise exception 'Entre de novo para lançar.';
  end if;

  if p_delta is null or p_delta = 0 then
    raise exception 'Informe quantas peças entram ou saem.';
  end if;

  if p_reason is null or char_length(btrim(p_reason)) = 0 then
    raise exception 'Informe o motivo do ajuste.';
  end if;

  select availability, archived_at
  into v_availability, v_archived
  from public.products
  where id = p_product_id
    and owner_id = v_owner;

  if not found then
    raise exception 'Escolha um produto da loja.';
  end if;

  if v_archived is not null then
    raise exception 'Esse produto está arquivado.';
  end if;

  if v_availability <> 'for_sale' then
    raise exception 'Produto sob encomenda não tem prateleira.';
  end if;

  insert into public.shelf_stock (product_id, owner_id, quantity)
  values (p_product_id, v_owner, 0)
  on conflict (product_id) do nothing;

  select quantity
  into v_quantity
  from public.shelf_stock
  where product_id = p_product_id
    and owner_id = v_owner
  for update;

  if v_quantity + p_delta < 0 then
    raise exception 'A prateleira não cobre essa saída.';
  end if;

  update public.shelf_stock
  set quantity = v_quantity + p_delta
  where product_id = p_product_id
    and owner_id = v_owner
  returning quantity into v_quantity;

  insert into public.shelf_adjustments (product_id, owner_id, quantity_delta, reason)
  values (p_product_id, v_owner, p_delta, btrim(p_reason));

  return v_quantity;
end;
$$;

create or replace function public.archive_product(p_product_id bigint)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_quantity integer;
begin
  if v_owner is null then
    raise exception 'Entre de novo para lançar.';
  end if;

  if not exists (
    select 1
    from public.products
    where id = p_product_id
      and owner_id = v_owner
  ) then
    raise exception 'Escolha um produto da loja.';
  end if;

  select quantity
  into v_quantity
  from public.shelf_stock
  where product_id = p_product_id
    and owner_id = v_owner
  for update;

  if coalesce(v_quantity, 0) <> 0 then
    raise exception 'A prateleira precisa estar em zero para arquivar.';
  end if;

  update public.products
  set archived_at = coalesce(archived_at, now())
  where id = p_product_id
    and owner_id = v_owner;
end;
$$;

create or replace function public.take_order_item_from_shelf(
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
  v_queued boolean;
  v_availability text;
  v_shelf integer;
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
    raise exception 'Não foi possível salvar o pedido.';
  end if;

  if v_status = 'draft' then
    raise exception 'O rascunho não mexe na prateleira.';
  end if;

  if v_status = 'ready' then
    raise exception 'Esse pedido já está pronto.';
  end if;

  if v_status <> 'confirmed' then
    raise exception 'Esse pedido não está confirmado.';
  end if;

  select product_id, quantity, taken_from_shelf, sent_to_queue
  into v_product_id, v_quantity, v_taken, v_queued
  from public.order_items
  where id = p_line_id
    and order_id = p_order_id
    and owner_id = v_owner
  for update;

  if v_product_id is null then
    raise exception 'Essa linha não está no pedido.';
  end if;

  if v_taken or v_queued then
    raise exception 'Essa linha já foi enviada ou saiu da prateleira.';
  end if;

  select availability
  into v_availability
  from public.products
  where id = v_product_id
    and owner_id = v_owner;

  if v_availability is distinct from 'for_sale' then
    raise exception 'Produto sob encomenda não tem prateleira.';
  end if;

  select quantity
  into v_shelf
  from public.shelf_stock
  where product_id = v_product_id
    and owner_id = v_owner
  for update;

  if coalesce(v_shelf, 0) < v_quantity then
    raise exception 'A prateleira não cobre a quantidade da linha.';
  end if;

  update public.shelf_stock
  set quantity = v_shelf - v_quantity
  where product_id = v_product_id
    and owner_id = v_owner;

  update public.order_items
  set taken_from_shelf = true
  where id = p_line_id
    and order_id = p_order_id
    and owner_id = v_owner;

  if not exists (
    select 1
    from public.order_items
    where order_id = p_order_id
      and owner_id = v_owner
      and taken_from_shelf = false
  ) then
    update public.orders
    set status = 'ready'
    where id = p_order_id
      and owner_id = v_owner;
    v_status := 'ready';
  end if;

  return jsonb_build_object(
    'orderId', p_order_id,
    'lineId', p_line_id,
    'status', v_status,
    'quantity', v_shelf - v_quantity,
    'takenFromShelf', true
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
      and owner_id = v_owner
      and status in ('draft', 'confirmed', 'ready');

    if v_id is null then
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

revoke all on function public.order_item_keep_product_name() from public, anon;
revoke all on function public.shelf_stock_only_for_sale() from public, anon;
revoke all on function public.adjust_shelf(bigint, integer, text) from public, anon;
revoke all on function public.archive_product(bigint) from public, anon;
revoke all on function public.take_order_item_from_shelf(bigint, bigint) from public, anon;

grant execute on function public.order_item_keep_product_name() to authenticated;
grant execute on function public.shelf_stock_only_for_sale() to authenticated;
grant execute on function public.adjust_shelf(bigint, integer, text) to authenticated;
grant execute on function public.archive_product(bigint) to authenticated;
grant execute on function public.take_order_item_from_shelf(bigint, bigint) to authenticated;
