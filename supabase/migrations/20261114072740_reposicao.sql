-- Reposição: produção sem cliente e sem pedido, na mesma fila.
-- A prateleira (shelf_stock) já existe. Pronto soma a quantidade.
-- Falha baixa só o filamento, guarda a tentativa e não soma a prateleira.

create table public.replenishments (
  id bigint generated always as identity primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  product_id bigint not null references public.products (id),
  quantity integer not null,
  production_status text not null,
  printer_id bigint references public.printers (id),
  stock_posted boolean not null default false,
  shelf_posted boolean not null default false,
  created_at timestamptz not null default now(),
  constraint replenishments_quantity_positive check (quantity > 0),
  constraint replenishments_status_known check (production_status in ('waiting', 'printing', 'ready')),
  constraint replenishments_shape check (
    (
      production_status = 'waiting'
      and printer_id is null
      and stock_posted = false
      and shelf_posted = false
    )
    or (
      production_status = 'printing'
      and printer_id is not null
      and stock_posted = false
      and shelf_posted = false
    )
    or (
      production_status = 'ready'
      and printer_id is not null
      and stock_posted = true
      and shelf_posted = true
    )
  )
);

comment on table public.replenishments is
  'Produção sem cliente e sem pedido, para aumentar a prateleira. Estados: waiting, printing, ready.';
comment on column public.replenishments.stock_posted is
  'Verdadeiro depois que concluir baixou filamento e embalagem. A segunda conclusão não baixa de novo.';
comment on column public.replenishments.shelf_posted is
  'Verdadeiro depois que concluir somou a quantidade na prateleira. A falha deixa isto falso.';

create index replenishments_owner_status_idx
  on public.replenishments (owner_id, production_status);

alter table public.production_attempts
  alter column order_item_id drop not null;

alter table public.production_attempts
  add column replenishment_id bigint references public.replenishments (id) on delete cascade;

alter table public.production_attempts
  add constraint production_attempts_one_job check (
    (order_item_id is not null and replenishment_id is null)
    or (order_item_id is null and replenishment_id is not null)
  );

create index production_attempts_replenishment_idx
  on public.production_attempts (replenishment_id, created_at);

alter table public.filament_consumptions
  alter column order_item_id drop not null;

alter table public.filament_consumptions
  add column replenishment_id bigint references public.replenishments (id) on delete cascade;

alter table public.filament_consumptions
  add constraint filament_consumptions_one_job check (
    (order_item_id is not null and replenishment_id is null)
    or (order_item_id is null and replenishment_id is not null)
  );

create index filament_consumptions_replenishment_idx
  on public.filament_consumptions (replenishment_id);

alter table public.packaging_consumptions
  alter column order_item_id drop not null;

alter table public.packaging_consumptions
  add column replenishment_id bigint references public.replenishments (id) on delete cascade;

alter table public.packaging_consumptions
  add constraint packaging_consumptions_one_job check (
    (order_item_id is not null and replenishment_id is null)
    or (order_item_id is null and replenishment_id is not null)
  );

create index packaging_consumptions_replenishment_idx
  on public.packaging_consumptions (replenishment_id);

alter table public.replenishments enable row level security;

create policy replenishments_select
  on public.replenishments
  for select
  to authenticated
  using ((select auth.uid()) = owner_id);

create policy replenishments_insert
  on public.replenishments
  for insert
  to authenticated
  with check ((select auth.uid()) = owner_id);

create policy replenishments_update
  on public.replenishments
  for update
  to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

revoke all on table public.replenishments from public, anon, authenticated;
grant select, insert, update on table public.replenishments to authenticated;
revoke all on sequence public.replenishments_id_seq from public, anon, authenticated;
grant usage, select on sequence public.replenishments_id_seq to authenticated;

create or replace function public.enqueue_replenishment(p_product_id bigint, p_quantity integer)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_availability text;
  v_id bigint;
begin
  if v_owner is null then
    raise exception 'Entre de novo para produzir.';
  end if;

  if p_quantity is null or p_quantity < 1 then
    raise exception 'Informe a quantidade da reposição.';
  end if;

  select availability
  into v_availability
  from public.products
  where id = p_product_id
    and owner_id = v_owner;

  if not found then
    raise exception 'Escolha um produto da loja.';
  end if;

  if v_availability is distinct from 'for_sale' then
    raise exception 'Produto sob encomenda não tem prateleira.';
  end if;

  insert into public.replenishments (owner_id, product_id, quantity, production_status)
  values (v_owner, p_product_id, p_quantity, 'waiting')
  returning id into v_id;

  return jsonb_build_object(
    'replenishmentId', v_id,
    'productId', p_product_id,
    'status', 'waiting',
    'quantity', p_quantity,
    'customerId', null,
    'orderId', null,
    'unpaidAlert', false
  );
end;
$$;

create or replace function public.start_replenishment(p_id bigint, p_printer_id bigint)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_quantity integer;
  v_product_id bigint;
begin
  if v_owner is null then
    raise exception 'Entre de novo para produzir.';
  end if;

  if not exists (
    select 1
    from public.printers
    where id = p_printer_id
      and owner_id = v_owner
  ) then
    raise exception 'Escolha a impressora.';
  end if;

  update public.replenishments
  set production_status = 'printing',
      printer_id = p_printer_id
  where id = p_id
    and owner_id = v_owner
    and production_status = 'waiting'
  returning quantity, product_id
  into v_quantity, v_product_id;

  if v_quantity is null then
    raise exception 'A linha precisa estar aguardando.';
  end if;

  return jsonb_build_object(
    'status', 'printing',
    'replenishmentId', p_id,
    'productId', v_product_id,
    'quantity', v_quantity,
    'printerId', p_printer_id
  );
end;
$$;

create or replace function public.post_replenishment(
  p_id bigint,
  p_outcome text,
  p_grams jsonb,
  p_packaging jsonb
) returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_status text;
  v_posted boolean;
  v_shelf_posted boolean;
  v_printer bigint;
  v_quantity integer;
  v_product_id bigint;
  v_item jsonb;
  v_type text;
  v_color text;
  v_grams integer;
  v_filament_id bigint;
  v_sku_id bigint;
  v_pack_quantity integer;
  v_shelf integer;
begin
  if v_owner is null then
    raise exception 'Entre de novo para produzir.';
  end if;

  if p_outcome is null or p_outcome not in ('complete', 'fail') then
    raise exception 'Não foi possível produzir.';
  end if;

  if p_grams is null or jsonb_typeof(p_grams) <> 'array' then
    raise exception 'Informe os gramas.';
  end if;

  select item.production_status, item.stock_posted, item.shelf_posted, item.printer_id, item.quantity, item.product_id
  into v_status, v_posted, v_shelf_posted, v_printer, v_quantity, v_product_id
  from public.replenishments as item
  where item.id = p_id
    and item.owner_id = v_owner
  for update;

  if v_quantity is null then
    raise exception 'Não foi possível produzir.';
  end if;

  if p_outcome = 'complete' and (v_posted or v_shelf_posted or v_status = 'ready') then
    select quantity
    into v_shelf
    from public.shelf_stock
    where product_id = v_product_id
      and owner_id = v_owner;

    return jsonb_build_object(
      'deducted', false,
      'status', v_status,
      'quantity', v_quantity,
      'productId', v_product_id,
      'shelfQuantity', coalesce(v_shelf, 0)
    );
  end if;

  if p_outcome = 'fail' and v_status is distinct from 'printing' then
    select quantity
    into v_shelf
    from public.shelf_stock
    where product_id = v_product_id
      and owner_id = v_owner;

    return jsonb_build_object(
      'deducted', false,
      'status', v_status,
      'quantity', v_quantity,
      'productId', v_product_id,
      'shelfQuantity', coalesce(v_shelf, 0)
    );
  end if;

  if v_status is distinct from 'printing' or v_printer is null then
    raise exception 'A linha precisa estar produzindo.';
  end if;

  for v_item in
    select element
    from jsonb_array_elements(p_grams) as gram(element)
  loop
    v_type := btrim(v_item ->> 'type');
    v_color := btrim(v_item ->> 'color');
    v_grams := (v_item ->> 'grams')::integer;
    if v_type is null or v_color is null or char_length(v_type) = 0 or char_length(v_color) = 0
      or v_grams is null or v_grams < 0 then
      raise exception 'Informe os gramas.';
    end if;
    if v_grams = 0 then
      continue;
    end if;

    insert into public.filaments (owner_id, type, color, grams)
    values (v_owner, v_type, v_color, 0)
    on conflict on constraint filaments_owner_type_color_key
    do nothing;

    select filament.id
    into v_filament_id
    from public.filaments as filament
    where filament.owner_id = v_owner
      and filament.type_key = lower(v_type)
      and filament.color_key = lower(v_color)
    for update;

    update public.filaments
    set grams = grams - v_grams
    where id = v_filament_id
      and owner_id = v_owner;

    insert into public.filament_consumptions (filament_id, owner_id, replenishment_id, grams, kind)
    values (v_filament_id, v_owner, p_id, v_grams, p_outcome);
  end loop;

  if p_outcome = 'complete' then
    if p_packaging is null or jsonb_typeof(p_packaging) <> 'array' then
      raise exception 'A embalagem não cobre a quantidade.';
    end if;

    for v_item in
      select element
      from jsonb_array_elements(p_packaging) as pack(element)
    loop
      v_sku_id := (v_item ->> 'skuId')::bigint;
      v_pack_quantity := (v_item ->> 'quantity')::integer;
      if v_sku_id is null or v_pack_quantity is null or v_pack_quantity < 1 then
        raise exception 'A embalagem não cobre a quantidade.';
      end if;

      update public.skus
      set quantity = quantity - v_pack_quantity
      where id = v_sku_id
        and owner_id = v_owner
        and quantity >= v_pack_quantity;

      if not found then
        raise exception 'A embalagem não cobre a quantidade.';
      end if;

      insert into public.packaging_consumptions (sku_id, owner_id, replenishment_id, quantity)
      values (v_sku_id, v_owner, p_id, v_pack_quantity);
    end loop;

    insert into public.shelf_stock (product_id, owner_id, quantity)
    values (v_product_id, v_owner, 0)
    on conflict (product_id) do nothing;

    select quantity
    into v_shelf
    from public.shelf_stock
    where product_id = v_product_id
      and owner_id = v_owner
    for update;

    if v_shelf is null then
      raise exception 'Produto sob encomenda não tem prateleira.';
    end if;

    update public.shelf_stock
    set quantity = v_shelf + v_quantity
    where product_id = v_product_id
      and owner_id = v_owner
    returning quantity into v_shelf;

    update public.replenishments
    set production_status = 'ready',
        stock_posted = true,
        shelf_posted = true
    where id = p_id
      and owner_id = v_owner;

    return jsonb_build_object(
      'deducted', true,
      'status', 'ready',
      'quantity', v_quantity,
      'productId', v_product_id,
      'shelfQuantity', v_shelf
    );
  end if;

  insert into public.production_attempts (replenishment_id, owner_id, printer_id, grams)
  values (p_id, v_owner, v_printer, p_grams);

  update public.replenishments
  set production_status = 'waiting',
      printer_id = null
  where id = p_id
    and owner_id = v_owner;

  select quantity
  into v_shelf
  from public.shelf_stock
  where product_id = v_product_id
    and owner_id = v_owner;

  return jsonb_build_object(
    'deducted', true,
    'status', 'waiting',
    'quantity', v_quantity,
    'productId', v_product_id,
    'shelfQuantity', coalesce(v_shelf, 0)
  );
end;
$$;

revoke all on function public.enqueue_replenishment(bigint, integer) from public, anon, authenticated;
revoke all on function public.start_replenishment(bigint, bigint) from public, anon, authenticated;
revoke all on function public.post_replenishment(bigint, text, jsonb, jsonb) from public, anon, authenticated;

grant execute on function public.enqueue_replenishment(bigint, integer) to authenticated;
grant execute on function public.start_replenishment(bigint, bigint) to authenticated;
grant execute on function public.post_replenishment(bigint, text, jsonb, jsonb) to authenticated;
