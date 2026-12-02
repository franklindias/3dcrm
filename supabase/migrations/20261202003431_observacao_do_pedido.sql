-- Observação do pedido e de cada linha. Texto livre, opcional, até 1000 caracteres.
-- Continua editável até a entrega. Entregue não altera.

alter table public.orders
  add column note text not null default '';

alter table public.orders
  add constraint orders_note_length check (char_length(note) <= 1000);

comment on column public.orders.note is
  'Observação do pedido. Opcional. Entregue não altera.';

alter table public.order_items
  add column note text not null default '';

alter table public.order_items
  add constraint order_items_note_length check (char_length(note) <= 1000);

comment on column public.order_items.note is
  'Observação desta linha. Não substitui a observação do pedido. Entregue não altera.';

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
    or new.promised_on is distinct from old.promised_on
    or new.note is distinct from old.note
  ) then
    raise exception 'Esse pedido já foi entregue.';
  end if;

  return new;
end;
$$;

drop function public.save_order(bigint, bigint, text, text, smallint, smallint, text, bigint, integer, jsonb);

create function public.save_order(
  p_order_id bigint,
  p_customer_id bigint,
  p_customer_name text,
  p_customer_phone text,
  p_birthday_day smallint,
  p_birthday_month smallint,
  p_discount_kind text,
  p_discount_cents bigint,
  p_discount_bps integer,
  p_note text,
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
  v_note text;
begin
  if v_owner is null then
    raise exception 'Entre de novo para salvar o pedido.';
  end if;

  if p_note is null or char_length(btrim(p_note)) > 1000 then
    raise exception 'A observação pode ter no máximo 1000 caracteres.';
  end if;
  v_note := btrim(p_note);

  if p_lines is null or jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) < 1 then
    raise exception 'Inclua ao menos uma linha.';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_lines) as line(element)
    where char_length(btrim(coalesce(element ->> 'note', ''))) > 1000
  ) then
    raise exception 'A observação pode ter no máximo 1000 caracteres.';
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
      discount_bps,
      note
    ) values (
      v_owner,
      v_customer_id,
      'draft',
      p_discount_kind,
      p_discount_cents,
      p_discount_bps,
      v_note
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
        discount_bps = p_discount_bps,
        note = v_note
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
          unit_price_cents = (v_line ->> 'unitPriceCents')::bigint,
          note = btrim(coalesce(v_line ->> 'note', ''))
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
        unit_price_cents,
        note
      ) values (
        v_id,
        v_owner,
        (v_line ->> 'productId')::bigint,
        v_index,
        (v_line ->> 'quantity')::integer,
        (v_line ->> 'unitPriceCents')::bigint,
        btrim(coalesce(v_line ->> 'note', ''))
      );
    end if;
  end loop;

  return jsonb_build_object('orderId', v_id, 'customerId', v_customer_id);
end;
$$;

revoke all on function public.save_order(bigint, bigint, text, text, smallint, smallint, text, bigint, integer, text, jsonb) from public, anon, authenticated;
grant execute on function public.save_order(bigint, bigint, text, text, smallint, smallint, text, bigint, integer, text, jsonb) to authenticated;
