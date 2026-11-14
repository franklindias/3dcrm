-- Cliente da loja. Aniversário guarda dia e mês; o ano não entra.

create table public.customers (
  id bigint generated always as identity primary key,
  owner_id uuid not null default auth.uid() references auth.users (id),
  name text not null,
  phone text not null,
  birthday_month smallint,
  birthday_day smallint,
  archived_at timestamptz,
  constraint customers_name_present check (char_length(btrim(name)) > 0),
  constraint customers_phone_present check (char_length(btrim(phone)) > 0),
  constraint customers_birthday_pair check (
    (birthday_day is null and birthday_month is null)
    or (birthday_day is not null and birthday_month is not null)
  ),
  constraint customers_birthday_month check (
    birthday_month is null or birthday_month between 1 and 12
  ),
  constraint customers_birthday_day check (
    birthday_day is null
    or (
      birthday_month is not null
      and birthday_day between 1 and (
        case birthday_month
          when 2 then 29
          when 4 then 30
          when 6 then 30
          when 9 then 30
          when 11 then 30
          else 31
        end
      )
    )
  )
);

comment on table public.customers is
  'Cliente da loja. Aniversário guarda dia e mês; o ano não entra.';

create index customers_owner_id_idx on public.customers (owner_id);

revoke all on table public.customers from anon, authenticated;
grant select, insert, update on table public.customers to authenticated;

revoke all on sequence public.customers_id_seq from anon, authenticated;
grant usage, select on sequence public.customers_id_seq to authenticated;

alter table public.customers enable row level security;

create policy customers_select_own
  on public.customers
  for select
  to authenticated
  using ((select auth.uid()) = owner_id);

create policy customers_insert_own
  on public.customers
  for insert
  to authenticated
  with check ((select auth.uid()) = owner_id);

create policy customers_update_own
  on public.customers
  for update
  to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
