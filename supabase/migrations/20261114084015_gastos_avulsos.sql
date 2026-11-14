-- Gasto avulso da loja. Compra de filamento e de insumo continua nascendo no estoque.

alter table public.expenses drop constraint expenses_category_known;

alter table public.expenses
  add constraint expenses_category_known
  check (category in (
    'supply',
    'filament',
    'rent',
    'electricity',
    'internet',
    'maintenance',
    'marketing'
  ));

-- Linha sob encomenda cancela sem mexer na prateleira.
-- Peça à venda que saiu da prateleira, ou que ficou pronta, volta para ela.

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

  select availability
  into v_availability
  from public.products
  where id = v_product_id
    and owner_id = v_owner;

  if (v_taken or v_production = 'ready') and v_availability = 'for_sale' then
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

-- Sincronização agendada da loja. O segredo fica no Vault e na função; este arquivo não guarda valor.

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

do $$
declare
  existing bigint;
begin
  select jobid
  into existing
  from cron.job
  where jobname = 'zernio-sincronizar-loja';

  if existing is not null then
    perform cron.unschedule(existing);
  end if;
end
$$;

select cron.schedule(
  'zernio-sincronizar-loja',
  '20 * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/zernio',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'X-Zernio-Schedule', (select decrypted_secret from vault.decrypted_secrets where name = 'zernio_sync_secret')
    ),
    body := '{"action":"scheduled_sync"}'::jsonb
  ) as request_id;
  $$
);
