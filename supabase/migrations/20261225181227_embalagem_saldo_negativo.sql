-- Permite saldo negativo de embalagem/insumo na baixa de produção e reposição.
-- O aviso de saldo curto acontece na Edge Function e na interface, igual ao filamento.

alter table public.skus
  drop constraint if exists skus_quantity_nonnegative;

create or replace function public.post_production(
  p_line_id bigint,
  p_outcome text,
  p_grams jsonb,
  p_packaging jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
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
        and owner_id = v_owner;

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
        and owner_id = v_owner;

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

revoke all on function public.post_production(bigint, text, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.post_replenishment(bigint, text, jsonb, jsonb) from public, anon, authenticated;

grant execute on function public.post_production(bigint, text, jsonb, jsonb) to authenticated;
grant execute on function public.post_replenishment(bigint, text, jsonb, jsonb) to authenticated;
