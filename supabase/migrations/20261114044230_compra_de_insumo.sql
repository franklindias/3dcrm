create table public.skus (
  id bigint generated always as identity primary key,
  name text not null,
  name_key text generated always as (lower(btrim(name))) stored,
  quantity integer not null,
  unit_cost_cents bigint not null,
  minimum integer,
  owner_id uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  constraint skus_name_not_blank check (char_length(btrim(name)) between 1 and 120),
  constraint skus_quantity_nonnegative check (quantity >= 0),
  constraint skus_unit_cost_positive check (unit_cost_cents > 0),
  constraint skus_minimum_nonnegative check (minimum is null or minimum >= 0),
  constraint skus_owner_name_key unique (owner_id, name_key)
);

create table public.expenses (
  id bigint generated always as identity primary key,
  amount_cents bigint not null,
  category text not null,
  occurred_on date not null,
  note text not null,
  sku_id bigint references public.skus (id),
  owner_id uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  constraint expenses_amount_positive check (amount_cents > 0),
  constraint expenses_category_known check (category in ('supply')),
  constraint expenses_note_not_blank check (char_length(btrim(note)) between 1 and 120)
);

create index expenses_sku_id_idx on public.expenses (sku_id);
create index expenses_owner_occurred_idx on public.expenses (owner_id, occurred_on desc);

create table public.sku_adjustments (
  id bigint generated always as identity primary key,
  sku_id bigint not null references public.skus (id),
  quantity_after integer not null,
  reason text not null,
  owner_id uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  constraint sku_adjustments_quantity_nonnegative check (quantity_after >= 0),
  constraint sku_adjustments_reason_not_blank check (char_length(btrim(reason)) between 1 and 280)
);

create index sku_adjustments_sku_id_idx on public.sku_adjustments (sku_id);
create index sku_adjustments_owner_id_idx on public.sku_adjustments (owner_id);

alter table public.skus enable row level security;
alter table public.expenses enable row level security;
alter table public.sku_adjustments enable row level security;

create policy skus_select on public.skus
  for select to authenticated
  using ((select auth.uid()) = owner_id);

create policy skus_insert on public.skus
  for insert to authenticated
  with check ((select auth.uid()) = owner_id);

create policy skus_update on public.skus
  for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy expenses_select on public.expenses
  for select to authenticated
  using ((select auth.uid()) = owner_id);

create policy expenses_insert on public.expenses
  for insert to authenticated
  with check ((select auth.uid()) = owner_id);

create policy sku_adjustments_select on public.sku_adjustments
  for select to authenticated
  using ((select auth.uid()) = owner_id);

create policy sku_adjustments_insert on public.sku_adjustments
  for insert to authenticated
  with check ((select auth.uid()) = owner_id);

revoke all on table public.skus from public, anon, authenticated;
revoke all on table public.expenses from public, anon, authenticated;
revoke all on table public.sku_adjustments from public, anon, authenticated;

grant select, insert, update on table public.skus to authenticated;
grant select, insert on table public.expenses to authenticated;
grant select, insert on table public.sku_adjustments to authenticated;

grant usage, select on sequence public.skus_id_seq to authenticated;
grant usage, select on sequence public.expenses_id_seq to authenticated;
grant usage, select on sequence public.sku_adjustments_id_seq to authenticated;

create or replace function public.record_sku_purchase(
  p_name text,
  p_quantity integer,
  p_unit_cost_cents bigint,
  p_expense_cents bigint,
  p_occurred_on date
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_sku public.skus%rowtype;
begin
  if v_owner is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;

  insert into public.skus (name, quantity, unit_cost_cents, owner_id)
  values (btrim(p_name), p_quantity, p_unit_cost_cents, v_owner)
  on conflict on constraint skus_owner_name_key
  do update
    set quantity = excluded.quantity,
        unit_cost_cents = excluded.unit_cost_cents
  returning * into v_sku;

  insert into public.expenses (amount_cents, category, occurred_on, note, sku_id, owner_id)
  values (p_expense_cents, 'supply', p_occurred_on, v_sku.name, v_sku.id, v_owner);
end;
$$;

create or replace function public.record_sku_adjustment(
  p_sku_id bigint,
  p_quantity integer,
  p_reason text
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_sku public.skus%rowtype;
begin
  if v_owner is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;

  update public.skus
    set quantity = p_quantity
    where id = p_sku_id
      and owner_id = v_owner
  returning * into v_sku;

  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  insert into public.sku_adjustments (sku_id, quantity_after, reason, owner_id)
  values (v_sku.id, v_sku.quantity, btrim(p_reason), v_owner);
end;
$$;

revoke all on function public.record_sku_purchase(text, integer, bigint, bigint, date) from public, anon;
revoke all on function public.record_sku_adjustment(bigint, integer, text) from public, anon;

grant execute on function public.record_sku_purchase(text, integer, bigint, bigint, date) to authenticated;
grant execute on function public.record_sku_adjustment(bigint, integer, text) to authenticated;
