-- Fila de produção. Confirmar o pedido não muda estas colunas.
-- A linha inteira tem um estado: waiting, printing ou ready.
-- Pronto baixa filamento e embalagem uma vez. Falha baixa só o filamento.

alter table public.order_items
  add column production_status text,
  add column printer_id bigint references public.printers (id),
  add column stock_posted boolean not null default false;

comment on column public.order_items.production_status is
  'waiting aguardando, printing produzindo, ready pronto. Nulo enquanto a linha não entra na fila.';
comment on column public.order_items.printer_id is
  'Impressora da passada atual. Não altera o preço cobrado. A falha devolve a linha sem impressora.';
comment on column public.order_items.stock_posted is
  'Verdadeiro depois que concluir baixou filamento e embalagem. A segunda conclusão não baixa de novo.';

alter table public.order_items
  add constraint order_items_production_status_known
    check (production_status is null or production_status in ('waiting', 'printing', 'ready')),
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
      and production_status = 'ready'
      and printer_id is not null
      and stock_posted = true
    )
  );

create index order_items_production_queue_idx
  on public.order_items (owner_id, production_status)
  where sent_to_queue;

create table public.production_attempts (
  id bigint generated always as identity primary key,
  order_item_id bigint not null references public.order_items (id) on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  printer_id bigint not null references public.printers (id),
  grams jsonb not null,
  created_at timestamptz not null default now(),
  constraint production_attempts_grams_array check (jsonb_typeof(grams) = 'array')
);

comment on table public.production_attempts is
  'Tentativa que falhou, guardada na linha. A linha volta para aguardando e a tentativa permanece.';

create index production_attempts_order_item_idx
  on public.production_attempts (order_item_id, created_at);

create table public.filament_consumptions (
  id bigint generated always as identity primary key,
  filament_id bigint not null references public.filaments (id),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  order_item_id bigint not null references public.order_items (id) on delete cascade,
  grams integer not null,
  kind text not null,
  created_at timestamptz not null default now(),
  constraint filament_consumptions_grams_positive check (grams > 0),
  constraint filament_consumptions_kind_known check (kind in ('complete', 'fail'))
);

comment on table public.filament_consumptions is
  'Consumo de filamento da linha. Não entra na média. O saldo pode ficar negativo.';

create index filament_consumptions_order_item_idx
  on public.filament_consumptions (order_item_id);

create table public.packaging_consumptions (
  id bigint generated always as identity primary key,
  sku_id bigint not null references public.skus (id),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  order_item_id bigint not null references public.order_items (id) on delete cascade,
  quantity integer not null,
  created_at timestamptz not null default now(),
  constraint packaging_consumptions_quantity_positive check (quantity > 0)
);

comment on table public.packaging_consumptions is
  'Embalagem baixada ao concluir a linha. A falha não grava aqui.';

create index packaging_consumptions_order_item_idx
  on public.packaging_consumptions (order_item_id);

alter table public.production_attempts enable row level security;
alter table public.filament_consumptions enable row level security;
alter table public.packaging_consumptions enable row level security;

create policy production_attempts_select
  on public.production_attempts
  for select
  to authenticated
  using ((select auth.uid()) = owner_id);

create policy production_attempts_insert
  on public.production_attempts
  for insert
  to authenticated
  with check ((select auth.uid()) = owner_id);

create policy production_attempts_delete
  on public.production_attempts
  for delete
  to authenticated
  using ((select auth.uid()) = owner_id);

create policy filament_consumptions_select
  on public.filament_consumptions
  for select
  to authenticated
  using ((select auth.uid()) = owner_id);

create policy filament_consumptions_insert
  on public.filament_consumptions
  for insert
  to authenticated
  with check ((select auth.uid()) = owner_id);

create policy filament_consumptions_delete
  on public.filament_consumptions
  for delete
  to authenticated
  using ((select auth.uid()) = owner_id);

create policy packaging_consumptions_select
  on public.packaging_consumptions
  for select
  to authenticated
  using ((select auth.uid()) = owner_id);

create policy packaging_consumptions_insert
  on public.packaging_consumptions
  for insert
  to authenticated
  with check ((select auth.uid()) = owner_id);

create policy packaging_consumptions_delete
  on public.packaging_consumptions
  for delete
  to authenticated
  using ((select auth.uid()) = owner_id);

revoke all on table public.production_attempts from public, anon, authenticated;
revoke all on table public.filament_consumptions from public, anon, authenticated;
revoke all on table public.packaging_consumptions from public, anon, authenticated;

grant select, insert, delete on table public.production_attempts to authenticated;
grant select, insert, delete on table public.filament_consumptions to authenticated;
grant select, insert, delete on table public.packaging_consumptions to authenticated;

grant usage, select on sequence public.production_attempts_id_seq to authenticated;
grant usage, select on sequence public.filament_consumptions_id_seq to authenticated;
grant usage, select on sequence public.packaging_consumptions_id_seq to authenticated;

create or replace function public.enqueue_order_items(p_line_ids bigint[])
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_count integer;
begin
  if v_owner is null then
    raise exception 'Entre de novo para produzir.';
  end if;

  if p_line_ids is null or cardinality(p_line_ids) < 1 then
    raise exception 'Escolha ao menos uma linha.';
  end if;

  update public.order_items as item
  set sent_to_queue = true,
      production_status = 'waiting'
  where item.owner_id = v_owner
    and item.id = any (p_line_ids)
    and item.sent_to_queue = false
    and item.taken_from_shelf = false
    and item.production_status is null
    and item.stock_posted = false
    and exists (
      select 1
      from public.orders as sale
      where sale.id = item.order_id
        and sale.owner_id = v_owner
        and sale.status = 'confirmed'
    );

  get diagnostics v_count = row_count;
  if v_count <> cardinality(p_line_ids) then
    raise exception 'Confirme o pedido antes de enviar para a fila.';
  end if;

  return jsonb_build_object('count', v_count);
end;
$$;

create or replace function public.start_order_item(p_line_id bigint, p_printer_id bigint)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_price bigint;
  v_quantity integer;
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

  update public.order_items
  set production_status = 'printing',
      printer_id = p_printer_id
  where id = p_line_id
    and owner_id = v_owner
    and sent_to_queue = true
    and production_status = 'waiting'
  returning unit_price_cents, quantity
  into v_price, v_quantity;

  if v_price is null then
    raise exception 'A linha precisa estar aguardando.';
  end if;

  return jsonb_build_object(
    'status', 'printing',
    'printerId', p_printer_id,
    'unitPriceCents', v_price,
    'quantity', v_quantity
  );
end;
$$;

create or replace function public.post_production(
  p_line_id bigint,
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

  if p_outcome = 'complete' and (v_posted or v_status = 'ready') then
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
    set production_status = 'ready',
        stock_posted = true
    where id = p_line_id
      and owner_id = v_owner
    returning unit_price_cents into v_price;

    return jsonb_build_object(
      'deducted', true,
      'status', 'ready',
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

revoke all on function public.enqueue_order_items(bigint[]) from public, anon, authenticated;
revoke all on function public.start_order_item(bigint, bigint) from public, anon, authenticated;
revoke all on function public.post_production(bigint, text, jsonb, jsonb) from public, anon, authenticated;

grant execute on function public.enqueue_order_items(bigint[]) to authenticated;
grant execute on function public.start_order_item(bigint, bigint) to authenticated;
grant execute on function public.post_production(bigint, text, jsonb, jsonb) to authenticated;
