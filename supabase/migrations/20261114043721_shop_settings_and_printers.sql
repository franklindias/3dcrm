create table public.shop_settings (
  id bigint generated always as identity primary key,
  owner_id uuid not null unique references auth.users (id) on delete cascade,
  kwh_centavos bigint not null default 0,
  failure_rate numeric not null default 0,
  profit_rate numeric not null default 0,
  tax_rate numeric not null default 0,
  labor_centavos_per_hour bigint not null default 0,
  filament_purchase_count integer not null default 3,
  constraint shop_settings_kwh_centavos_nonnegative check (kwh_centavos >= 0),
  constraint shop_settings_failure_rate_nonnegative check (failure_rate >= 0),
  constraint shop_settings_profit_rate_nonnegative check (profit_rate >= 0),
  constraint shop_settings_tax_rate_nonnegative check (tax_rate >= 0),
  constraint shop_settings_labor_centavos_nonnegative check (labor_centavos_per_hour >= 0),
  constraint shop_settings_filament_purchase_count_positive check (filament_purchase_count >= 1)
);

comment on table public.shop_settings is 'Parâmetros da loja. Dinheiro em centavos. Taxas são frações.';
comment on column public.shop_settings.kwh_centavos is 'Tarifa em centavos por kWh.';
comment on column public.shop_settings.labor_centavos_per_hour is 'Custo-hora da mão de obra, em centavos.';
comment on column public.shop_settings.filament_purchase_count is 'Quantas compras entram na média do filamento. Começa em 3.';
comment on column public.shop_settings.tax_rate is 'Carga tributária, fração. Começa em zero.';

create table public.printers (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users (id) on delete cascade,
  purchase_price_centavos bigint not null,
  useful_life_hours integer not null,
  watts integer not null,
  constraint printers_purchase_price_nonnegative check (purchase_price_centavos >= 0),
  constraint printers_useful_life_hours_positive check (useful_life_hours > 0),
  constraint printers_watts_nonnegative check (watts >= 0)
);

comment on table public.printers is 'Impressoras da loja. Preço em centavos. Vida útil em horas.';
comment on column public.printers.purchase_price_centavos is 'Preço de compra em centavos.';
comment on column public.printers.useful_life_hours is 'Vida útil em horas. Zero não grava.';
comment on column public.printers.watts is 'Potência em watts.';

create index printers_owner_id_idx on public.printers (owner_id);

alter table public.shop_settings enable row level security;
alter table public.printers enable row level security;

create policy shop_settings_select
on public.shop_settings
for select
to authenticated
using ((select auth.uid()) = owner_id);

create policy shop_settings_insert
on public.shop_settings
for insert
to authenticated
with check ((select auth.uid()) = owner_id);

create policy shop_settings_update
on public.shop_settings
for update
to authenticated
using ((select auth.uid()) = owner_id)
with check ((select auth.uid()) = owner_id);

create policy printers_select
on public.printers
for select
to authenticated
using ((select auth.uid()) = owner_id);

create policy printers_insert
on public.printers
for insert
to authenticated
with check ((select auth.uid()) = owner_id);

revoke all on table public.shop_settings from anon, public;
revoke all on table public.printers from anon, public;
revoke all on sequence public.shop_settings_id_seq from anon, public;
revoke all on sequence public.printers_id_seq from anon, public;

grant select, insert, update on table public.shop_settings to authenticated;
grant select, insert on table public.printers to authenticated;
grant select, insert, update, delete on table public.shop_settings to service_role;
grant select, insert, update, delete on table public.printers to service_role;

grant usage, select on sequence public.shop_settings_id_seq to authenticated, service_role;
grant usage, select on sequence public.printers_id_seq to authenticated, service_role;
