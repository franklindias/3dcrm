-- Depois da impressão a linha fica em manipulação. Pronto é uma etapa seguinte.

alter table public.order_items
  drop constraint order_items_production_status_known;

alter table public.order_items
  drop constraint order_items_production_shape;

alter table public.order_items
  add constraint order_items_production_status_known
    check (
      production_status is null
      or production_status in ('waiting', 'printing', 'handling', 'ready')
    );

alter table public.order_items
  add constraint order_items_production_shape check (
    (
      sent_to_queue = false
      and production_status is null
      and printer_id is null
      and stock_posted = false
    )
    or (
      sent_to_queue = true
      and production_status = 'waiting'
      and printer_id is null
      and stock_posted = false
    )
    or (
      sent_to_queue = true
      and production_status = 'printing'
      and printer_id is not null
      and stock_posted = false
    )
    or (
      sent_to_queue = true
      and production_status = 'handling'
      and printer_id is not null
      and stock_posted = true
    )
    or (
      sent_to_queue = true
      and production_status = 'ready'
      and printer_id is not null
      and stock_posted = true
    )
  );

comment on column public.order_items.production_status is
  'waiting aguardando, printing produzindo, handling manipulação, ready pronto. Nulo enquanto a linha não entra na fila.';

create or replace function public.post_production(
  p_line_id bigint,
  p_outcome text,
  p_grams jsonb,
  p_packaging jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_owner uuid := auth.uid();
  v_status text;
  v_posted boolean;
  v_printer bigint;
  v_price bigint;
  v_item jsonb;
  v_type text;
  v_color text;
  v_grams integer;
  v_filament_id bigint;
  v_sku_id bigint;
  v_quantity integer;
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

  select item.production_status, item.stock_posted, item.printer_id, item.unit_price_cents
  into v_status, v_posted, v_printer, v_price
  from public.order_items as item
  where item.id = p_line_id
    and item.owner_id = v_owner
  for update;

  if v_price is null then
    raise exception 'Não foi possível produzir.';
  end if;

  if p_outcome = 'complete' and (v_posted or v_status in ('handling', 'ready')) then
    return jsonb_build_object(
      'deducted', false,
      'status', v_status,
      'unitPriceCents', v_price
    );
  end if;

  if p_outcome = 'fail' and v_status is distinct from 'printing' then
    return jsonb_build_object(
      'deducted', false,
      'status', v_status,
      'unitPriceCents', v_price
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

    insert into public.filament_consumptions (filament_id, owner_id, order_item_id, grams, kind)
    values (v_filament_id, v_owner, p_line_id, v_grams, p_outcome);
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
      v_quantity := (v_item ->> 'quantity')::integer;
      if v_sku_id is null or v_quantity is null or v_quantity < 1 then
        raise exception 'A embalagem não cobre a quantidade.';
      end if;

      update public.skus
      set quantity = quantity - v_quantity
      where id = v_sku_id
        and owner_id = v_owner
        and quantity >= v_quantity;

      if not found then
        raise exception 'A embalagem não cobre a quantidade.';
      end if;

      insert into public.packaging_consumptions (sku_id, owner_id, order_item_id, quantity)
      values (v_sku_id, v_owner, p_line_id, v_quantity);
    end loop;

    update public.order_items
    set production_status = 'handling',
        stock_posted = true
    where id = p_line_id
      and owner_id = v_owner
    returning unit_price_cents into v_price;

    return jsonb_build_object(
      'deducted', true,
      'status', 'handling',
      'unitPriceCents', v_price
    );
  end if;

  insert into public.production_attempts (order_item_id, owner_id, printer_id, grams)
  values (p_line_id, v_owner, v_printer, p_grams);

  update public.order_items
  set production_status = 'waiting',
      printer_id = null
  where id = p_line_id
    and owner_id = v_owner
  returning unit_price_cents into v_price;

  return jsonb_build_object(
    'deducted', true,
    'status', 'waiting',
    'unitPriceCents', v_price
  );
end;
$$;

create or replace function public.finish_order_handling(p_order_id bigint)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_owner uuid := auth.uid();
  v_order_status text;
  v_updated integer := 0;
begin
  if v_owner is null then
    raise exception 'Entre de novo para produzir.';
  end if;

  select status
  into v_order_status
  from public.orders
  where id = p_order_id
    and owner_id = v_owner
  for update;

  if v_order_status is null then
    raise exception 'Não foi possível produzir.';
  end if;

  if v_order_status not in ('confirmed', 'ready') then
    raise exception 'Não foi possível produzir.';
  end if;

  update public.order_items
  set production_status = 'ready'
  where order_id = p_order_id
    and owner_id = v_owner
    and canceled = false
    and production_status = 'handling';

  get diagnostics v_updated = row_count;

  if not exists (
    select 1
    from public.order_items
    where order_id = p_order_id
      and owner_id = v_owner
      and canceled = false
      and taken_from_shelf = false
      and production_status is distinct from 'ready'
  ) then
    update public.orders
    set status = 'ready'
    where id = p_order_id
      and owner_id = v_owner
      and status = 'confirmed';
    v_order_status := 'ready';
  end if;

  return jsonb_build_object(
    'orderId', p_order_id,
    'updated', v_updated,
    'status', v_order_status
  );
end;
$$;

revoke all on function public.finish_order_handling(bigint) from public, anon, authenticated;
grant execute on function public.finish_order_handling(bigint) to authenticated;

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

  if v_taken or v_production in ('ready', 'handling') then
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
