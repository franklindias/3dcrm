-- O nome identifica a máquina na escolha. A impressora não faz parte do produto:
-- ela entra só na simulação do preço e, de novo, quando a linha vai para a impressora.

alter table public.printers
  add column name text;

update public.printers
set name = 'Impressora ' || id::text
where name is null or btrim(name) = '';

alter table public.printers
  alter column name set not null;

alter table public.printers
  add constraint printers_name_not_blank
  check (char_length(btrim(name)) between 1 and 80);

comment on column public.printers.name is
  'Nome da máquina, como aparece na escolha.';

drop index if exists public.products_printer_id_idx;

alter table public.products
  drop column printer_id;

drop function public.save_priced_product(bigint, text, text, integer, bigint, integer, numeric, numeric, numeric, bigint, bigint, jsonb, jsonb, jsonb, boolean, jsonb, boolean);

create or replace function public.save_priced_product(
  p_id bigint,
  p_name text,
  p_availability text,
  p_print_minutes integer,
  p_handling_minutes integer,
  p_failure_rate numeric,
  p_profit_rate numeric,
  p_tax_rate numeric,
  p_suggested_cents bigint,
  p_base_cents bigint,
  p_memory jsonb,
  p_filaments jsonb,
  p_packaging jsonb,
  p_keep_quote boolean,
  p_quote_inputs jsonb default null,
  p_keep_base boolean default false
) returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_id bigint;
  v_suggested bigint;
  v_base bigint;
begin
  if v_owner is null then
    raise exception 'Entre de novo para salvar o produto.';
  end if;

  if p_name is null or char_length(btrim(p_name)) = 0 then
    raise exception 'Informe o nome do produto.';
  end if;

  if p_availability is null or p_availability not in ('for_sale', 'made_to_order') then
    raise exception 'Escolha se o produto está à venda ou sob encomenda.';
  end if;

  if p_print_minutes is null or p_print_minutes < 0 or p_handling_minutes is null or p_handling_minutes < 0 then
    raise exception 'Confira nome, composição e impressora.';
  end if;

  if p_filaments is null or jsonb_typeof(p_filaments) <> 'array' or jsonb_array_length(p_filaments) < 1 then
    raise exception 'Informe ao menos uma linha de filamento.';
  end if;

  if p_packaging is null or jsonb_typeof(p_packaging) <> 'array' then
    raise exception 'Confira as embalagens.';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_packaging) as packaging(element)
    where not exists (
      select 1
      from public.skus
      where id = (element ->> 'skuId')::bigint
        and owner_id = v_owner
    )
  ) then
    raise exception 'Escolha uma embalagem da loja.';
  end if;

  if p_id is null then
    insert into public.products (
      owner_id,
      name,
      availability,
      print_minutes,
      handling_minutes,
      failure_rate,
      profit_rate,
      tax_rate,
      suggested_cents,
      base_cents,
      quote_memory,
      quote_inputs
    ) values (
      v_owner,
      btrim(p_name),
      p_availability,
      p_print_minutes,
      p_handling_minutes,
      p_failure_rate,
      p_profit_rate,
      p_tax_rate,
      case when p_keep_quote then null else p_suggested_cents end,
      p_base_cents,
      case when p_keep_quote then null else p_memory end,
      case when p_keep_quote then null else p_quote_inputs end
    )
    returning id, suggested_cents, base_cents
    into v_id, v_suggested, v_base;
  elsif p_keep_quote then
    update public.products
    set name = btrim(p_name),
        availability = p_availability,
        print_minutes = p_print_minutes,
        handling_minutes = p_handling_minutes,
        base_cents = p_base_cents
    where id = p_id
      and owner_id = v_owner
    returning id, suggested_cents, base_cents
    into v_id, v_suggested, v_base;
  elsif p_keep_base then
    update public.products
    set name = btrim(p_name),
        availability = p_availability,
        print_minutes = p_print_minutes,
        handling_minutes = p_handling_minutes,
        failure_rate = p_failure_rate,
        profit_rate = p_profit_rate,
        tax_rate = p_tax_rate,
        suggested_cents = p_suggested_cents,
        quote_memory = p_memory,
        quote_inputs = p_quote_inputs
    where id = p_id
      and owner_id = v_owner
    returning id, suggested_cents, base_cents
    into v_id, v_suggested, v_base;
  else
    update public.products
    set name = btrim(p_name),
        availability = p_availability,
        print_minutes = p_print_minutes,
        handling_minutes = p_handling_minutes,
        failure_rate = p_failure_rate,
        profit_rate = p_profit_rate,
        tax_rate = p_tax_rate,
        suggested_cents = p_suggested_cents,
        base_cents = p_base_cents,
        quote_memory = p_memory,
        quote_inputs = p_quote_inputs
    where id = p_id
      and owner_id = v_owner
    returning id, suggested_cents, base_cents
    into v_id, v_suggested, v_base;
  end if;

  if v_id is null then
    raise exception 'Não foi possível salvar o produto.';
  end if;

  delete from public.product_filaments
  where product_id = v_id
    and owner_id = v_owner;

  delete from public.product_packaging
  where product_id = v_id
    and owner_id = v_owner;

  insert into public.product_filaments (product_id, owner_id, position, type, color, grams)
  select
    v_id,
    v_owner,
    (filament.ordinality - 1)::integer,
    btrim(filament.element ->> 'type'),
    btrim(filament.element ->> 'color'),
    (filament.element ->> 'grams')::integer
  from jsonb_array_elements(p_filaments) with ordinality as filament(element, ordinality);

  insert into public.product_packaging (product_id, owner_id, sku_id, position, quantity)
  select
    v_id,
    v_owner,
    (packaging.element ->> 'skuId')::bigint,
    (packaging.ordinality - 1)::integer,
    (packaging.element ->> 'quantity')::integer
  from jsonb_array_elements(p_packaging) with ordinality as packaging(element, ordinality);

  return jsonb_build_object(
    'productId', v_id,
    'suggestedCents', v_suggested,
    'baseCents', v_base
  );
end;
$$;

revoke all on function public.save_priced_product(bigint, text, text, integer, integer, numeric, numeric, numeric, bigint, bigint, jsonb, jsonb, jsonb, boolean, jsonb, boolean) from public, anon, authenticated;
grant execute on function public.save_priced_product(bigint, text, text, integer, integer, numeric, numeric, numeric, bigint, bigint, jsonb, jsonb, jsonb, boolean, jsonb, boolean) to authenticated;
