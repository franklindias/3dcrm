-- Produto com composição de uma unidade, preço sugerido e preço base.
-- Dinheiro em centavos. Gramas e minutos inteiros. A fórmula não mora aqui.

create table public.products (
  id bigint generated always as identity primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  availability text not null,
  print_minutes integer not null,
  printer_id bigint not null references public.printers (id),
  handling_minutes integer not null,
  failure_rate numeric not null,
  profit_rate numeric not null,
  tax_rate numeric not null,
  suggested_cents bigint,
  base_cents bigint,
  quote_memory jsonb,
  created_at timestamptz not null default now(),
  constraint products_name_not_blank check (char_length(btrim(name)) between 1 and 120),
  constraint products_availability_known check (availability in ('for_sale', 'made_to_order')),
  constraint products_print_minutes_nonnegative check (print_minutes >= 0),
  constraint products_handling_minutes_nonnegative check (handling_minutes >= 0),
  constraint products_failure_rate_nonnegative check (failure_rate >= 0),
  constraint products_profit_rate_nonnegative check (profit_rate >= 0),
  constraint products_tax_rate_nonnegative check (tax_rate >= 0),
  constraint products_suggested_nonnegative check (suggested_cents is null or suggested_cents >= 0),
  constraint products_base_nonnegative check (base_cents is null or base_cents >= 0)
);

comment on table public.products is 'Peça do catálogo. Preço sugerido e preço base em centavos.';
comment on column public.products.availability is 'for_sale à venda, made_to_order sob encomenda.';
comment on column public.products.suggested_cents is 'Preço sugerido da última vez em que o produto foi calculado.';
comment on column public.products.base_cents is 'Preço de venda. Nasce do sugerido e pode ser ajustado.';
comment on column public.products.quote_memory is 'Parcelas da última memória bem-sucedida, já arredondadas, em centavos.';
comment on column public.products.failure_rate is 'Taxa de falha copiada dos parâmetros ao criar o produto.';
comment on column public.products.profit_rate is 'Taxa de lucro copiada dos parâmetros ao criar o produto.';
comment on column public.products.tax_rate is 'Carga tributária copiada dos parâmetros ao criar o produto.';

create index products_owner_availability_idx on public.products (owner_id, availability);
create index products_printer_id_idx on public.products (printer_id);

create table public.product_filaments (
  id bigint generated always as identity primary key,
  product_id bigint not null references public.products (id) on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  position integer not null,
  type text not null,
  color text not null,
  grams integer not null,
  constraint product_filaments_position_nonnegative check (position >= 0),
  constraint product_filaments_type_not_blank check (char_length(btrim(type)) between 1 and 80),
  constraint product_filaments_color_not_blank check (char_length(btrim(color)) between 1 and 80),
  constraint product_filaments_grams_positive check (grams > 0),
  constraint product_filaments_product_position unique (product_id, position)
);

comment on table public.product_filaments is 'Linha de filamento da composição de uma unidade.';

create index product_filaments_product_id_idx on public.product_filaments (product_id);
create index product_filaments_owner_id_idx on public.product_filaments (owner_id);

create table public.product_packaging (
  id bigint generated always as identity primary key,
  product_id bigint not null references public.products (id) on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  sku_id bigint not null references public.skus (id),
  position integer not null,
  quantity integer not null,
  constraint product_packaging_position_nonnegative check (position >= 0),
  constraint product_packaging_quantity_positive check (quantity > 0),
  constraint product_packaging_product_position unique (product_id, position)
);

comment on table public.product_packaging is 'Embalagem da composição: quantidade vezes o custo unitário do insumo.';

create index product_packaging_product_id_idx on public.product_packaging (product_id);
create index product_packaging_owner_id_idx on public.product_packaging (owner_id);
create index product_packaging_sku_id_idx on public.product_packaging (sku_id);

alter table public.products enable row level security;
alter table public.product_filaments enable row level security;
alter table public.product_packaging enable row level security;

create policy products_select on public.products
  for select to authenticated
  using ((select auth.uid()) = owner_id);

create policy products_insert on public.products
  for insert to authenticated
  with check ((select auth.uid()) = owner_id);

create policy products_update on public.products
  for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy products_delete on public.products
  for delete to authenticated
  using ((select auth.uid()) = owner_id);

create policy product_filaments_select on public.product_filaments
  for select to authenticated
  using ((select auth.uid()) = owner_id);

create policy product_filaments_insert on public.product_filaments
  for insert to authenticated
  with check ((select auth.uid()) = owner_id);

create policy product_filaments_update on public.product_filaments
  for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy product_filaments_delete on public.product_filaments
  for delete to authenticated
  using ((select auth.uid()) = owner_id);

create policy product_packaging_select on public.product_packaging
  for select to authenticated
  using ((select auth.uid()) = owner_id);

create policy product_packaging_insert on public.product_packaging
  for insert to authenticated
  with check ((select auth.uid()) = owner_id);

create policy product_packaging_update on public.product_packaging
  for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy product_packaging_delete on public.product_packaging
  for delete to authenticated
  using ((select auth.uid()) = owner_id);

revoke all on table public.products from public, anon, authenticated;
revoke all on table public.product_filaments from public, anon, authenticated;
revoke all on table public.product_packaging from public, anon, authenticated;

grant select, insert, update, delete on table public.products to authenticated;
grant select, insert, update, delete on table public.product_filaments to authenticated;
grant select, insert, update, delete on table public.product_packaging to authenticated;

grant select, insert, update, delete on table public.products to service_role;
grant select, insert, update, delete on table public.product_filaments to service_role;
grant select, insert, update, delete on table public.product_packaging to service_role;

grant usage, select on sequence public.products_id_seq to authenticated, service_role;
grant usage, select on sequence public.product_filaments_id_seq to authenticated, service_role;
grant usage, select on sequence public.product_packaging_id_seq to authenticated, service_role;

create or replace function public.save_priced_product(
  p_id bigint,
  p_name text,
  p_availability text,
  p_print_minutes integer,
  p_printer_id bigint,
  p_handling_minutes integer,
  p_failure_rate numeric,
  p_profit_rate numeric,
  p_tax_rate numeric,
  p_suggested_cents bigint,
  p_base_cents bigint,
  p_memory jsonb,
  p_filaments jsonb,
  p_packaging jsonb,
  p_keep_quote boolean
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

  if p_printer_id is null or not exists (
    select 1
    from public.printers
    where id = p_printer_id
      and owner_id = v_owner
  ) then
    raise exception 'Escolha uma impressora da loja.';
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
      printer_id,
      handling_minutes,
      failure_rate,
      profit_rate,
      tax_rate,
      suggested_cents,
      base_cents,
      quote_memory
    ) values (
      v_owner,
      btrim(p_name),
      p_availability,
      p_print_minutes,
      p_printer_id,
      p_handling_minutes,
      p_failure_rate,
      p_profit_rate,
      p_tax_rate,
      case when p_keep_quote then null else p_suggested_cents end,
      p_base_cents,
      case when p_keep_quote then null else p_memory end
    )
    returning id, suggested_cents, base_cents
    into v_id, v_suggested, v_base;
  elsif p_keep_quote then
    update public.products
    set name = btrim(p_name),
        availability = p_availability,
        print_minutes = p_print_minutes,
        printer_id = p_printer_id,
        handling_minutes = p_handling_minutes,
        base_cents = p_base_cents
    where id = p_id
      and owner_id = v_owner
    returning id, suggested_cents, base_cents
    into v_id, v_suggested, v_base;
  else
    update public.products
    set name = btrim(p_name),
        availability = p_availability,
        print_minutes = p_print_minutes,
        printer_id = p_printer_id,
        handling_minutes = p_handling_minutes,
        failure_rate = p_failure_rate,
        profit_rate = p_profit_rate,
        tax_rate = p_tax_rate,
        suggested_cents = p_suggested_cents,
        base_cents = p_base_cents,
        quote_memory = p_memory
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

revoke all on function public.save_priced_product(bigint, text, text, integer, bigint, integer, numeric, numeric, numeric, bigint, bigint, jsonb, jsonb, jsonb, boolean) from public, anon, authenticated;
grant execute on function public.save_priced_product(bigint, text, text, integer, bigint, integer, numeric, numeric, numeric, bigint, bigint, jsonb, jsonb, jsonb, boolean) to authenticated;
