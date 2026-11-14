-- Saldo de filamento por tipo e cor. A média é calculada no módulo de domínio.
-- O gasto da compra entra na tabela expenses, que a compra de insumo já criou.

create table public.filaments (
  id bigint generated always as identity primary key,
  owner_id uuid not null default auth.uid() references auth.users (id),
  type text not null,
  color text not null,
  grams integer not null,
  average_cents_per_kg bigint,
  type_key text generated always as (lower(btrim(type))) stored,
  color_key text generated always as (lower(btrim(color))) stored,
  created_at timestamptz not null default now(),
  constraint filaments_type_not_blank check (char_length(btrim(type)) between 1 and 80),
  constraint filaments_color_not_blank check (char_length(btrim(color)) between 1 and 80),
  constraint filaments_average_nonnegative check (
    average_cents_per_kg is null or average_cents_per_kg >= 0
  ),
  constraint filaments_owner_type_color_key unique (owner_id, type_key, color_key)
);

comment on column public.filaments.average_cents_per_kg is
  'Centavos por quilograma. Calculado no módulo de domínio a partir das últimas compras.';

create table public.filament_purchases (
  id bigint generated always as identity primary key,
  filament_id bigint not null references public.filaments (id),
  owner_id uuid not null default auth.uid() references auth.users (id),
  purchased_on date not null,
  grams integer not null,
  amount_cents bigint not null,
  created_at timestamptz not null default now(),
  constraint filament_purchases_grams_positive check (grams > 0),
  constraint filament_purchases_amount_positive check (amount_cents > 0)
);

create index filament_purchases_owner_filament_idx
  on public.filament_purchases (owner_id, filament_id, purchased_on, id);

create table public.filament_adjustments (
  id bigint generated always as identity primary key,
  filament_id bigint not null references public.filaments (id),
  owner_id uuid not null default auth.uid() references auth.users (id),
  grams_delta integer not null,
  reason text not null,
  created_at timestamptz not null default now(),
  constraint filament_adjustments_delta_nonzero check (grams_delta <> 0),
  constraint filament_adjustments_reason_not_blank check (char_length(btrim(reason)) between 1 and 280)
);

create index filament_adjustments_owner_filament_idx
  on public.filament_adjustments (owner_id, filament_id);

alter table public.expenses drop constraint expenses_category_known;

alter table public.expenses
  add constraint expenses_category_known check (category in ('supply', 'filament'));

alter table public.expenses
  add column filament_purchase_id bigint unique references public.filament_purchases (id);

alter table public.filaments enable row level security;
alter table public.filament_purchases enable row level security;
alter table public.filament_adjustments enable row level security;

create policy filaments_select on public.filaments
  for select to authenticated
  using ((select auth.uid()) = owner_id);

create policy filaments_insert on public.filaments
  for insert to authenticated
  with check ((select auth.uid()) = owner_id);

create policy filaments_update on public.filaments
  for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy filament_purchases_select on public.filament_purchases
  for select to authenticated
  using ((select auth.uid()) = owner_id);

create policy filament_purchases_insert on public.filament_purchases
  for insert to authenticated
  with check ((select auth.uid()) = owner_id);

create policy filament_adjustments_select on public.filament_adjustments
  for select to authenticated
  using ((select auth.uid()) = owner_id);

create policy filament_adjustments_insert on public.filament_adjustments
  for insert to authenticated
  with check ((select auth.uid()) = owner_id);

revoke all on table public.filaments from public, anon, authenticated;
revoke all on table public.filament_purchases from public, anon, authenticated;
revoke all on table public.filament_adjustments from public, anon, authenticated;

grant select, insert, update on table public.filaments to authenticated;
grant select, insert on table public.filament_purchases to authenticated;
grant select, insert on table public.filament_adjustments to authenticated;

grant usage, select on sequence public.filaments_id_seq to authenticated;
grant usage, select on sequence public.filament_purchases_id_seq to authenticated;
grant usage, select on sequence public.filament_adjustments_id_seq to authenticated;

create or replace function public.record_filament_purchase(
  p_type text,
  p_color text,
  p_purchased_on date,
  p_grams integer,
  p_amount_cents bigint,
  p_average_cents_per_kg bigint
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_id bigint;
  v_grams integer;
  v_purchase_id bigint;
  v_type text;
  v_color text;
  v_note text;
begin
  if v_owner is null then
    raise exception 'Entre de novo para lançar.';
  end if;

  if p_grams is null or p_grams <= 0 then
    raise exception 'A compra precisa de gramas.';
  end if;

  if p_amount_cents is null or p_amount_cents <= 0 then
    raise exception 'Informe o valor da compra.';
  end if;

  if p_average_cents_per_kg is null or p_average_cents_per_kg < 0 then
    raise exception 'A média precisa de ao menos uma compra.';
  end if;

  if p_type is null or char_length(btrim(p_type)) = 0 or p_color is null or char_length(btrim(p_color)) = 0 then
    raise exception 'Informe o tipo e a cor.';
  end if;

  insert into public.filaments as filament (owner_id, type, color, grams, average_cents_per_kg)
  values (v_owner, btrim(p_type), btrim(p_color), p_grams, p_average_cents_per_kg)
  on conflict on constraint filaments_owner_type_color_key
  do update
    set grams = filament.grams + excluded.grams,
        average_cents_per_kg = excluded.average_cents_per_kg
  returning filament.id, filament.grams, filament.type, filament.color
  into v_id, v_grams, v_type, v_color;

  insert into public.filament_purchases (filament_id, owner_id, purchased_on, grams, amount_cents)
  values (v_id, v_owner, p_purchased_on, p_grams, p_amount_cents)
  returning id into v_purchase_id;

  v_note := left(v_type || ' ' || v_color, 120);

  insert into public.expenses (amount_cents, category, occurred_on, note, filament_purchase_id, owner_id)
  values (p_amount_cents, 'filament', p_purchased_on, v_note, v_purchase_id, v_owner);

  return jsonb_build_object(
    'grams', v_grams,
    'averageCentsPerKg', p_average_cents_per_kg
  );
end;
$$;

create or replace function public.adjust_filament(
  p_type text,
  p_color text,
  p_grams_delta integer,
  p_reason text
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_id bigint;
  v_grams integer;
  v_average bigint;
begin
  if v_owner is null then
    raise exception 'Entre de novo para lançar.';
  end if;

  if p_grams_delta is null or p_grams_delta = 0 then
    raise exception 'Informe quantos gramas entram ou saem.';
  end if;

  if p_reason is null or char_length(btrim(p_reason)) = 0 then
    raise exception 'Informe o motivo do ajuste.';
  end if;

  select filament.id, filament.grams, filament.average_cents_per_kg
  into v_id, v_grams, v_average
  from public.filaments as filament
  where filament.owner_id = v_owner
    and filament.type_key = lower(btrim(p_type))
    and filament.color_key = lower(btrim(p_color))
  for update;

  if v_id is null then
    raise exception 'Não há saldo desse filamento para ajustar.';
  end if;

  update public.filaments
  set grams = grams + p_grams_delta
  where id = v_id
    and owner_id = v_owner
  returning grams into v_grams;

  insert into public.filament_adjustments (filament_id, owner_id, grams_delta, reason)
  values (v_id, v_owner, p_grams_delta, btrim(p_reason));

  return jsonb_build_object(
    'grams', v_grams,
    'averageCentsPerKg', v_average
  );
end;
$$;

revoke all on function public.record_filament_purchase(text, text, date, integer, bigint, bigint) from public, anon, authenticated;
revoke all on function public.adjust_filament(text, text, integer, text) from public, anon, authenticated;
grant execute on function public.record_filament_purchase(text, text, date, integer, bigint, bigint) to authenticated;
grant execute on function public.adjust_filament(text, text, integer, text) to authenticated;
