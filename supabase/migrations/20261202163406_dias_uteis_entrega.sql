-- Dias úteis da sugestão de entrega. 1 é segunda, 7 é domingo.
-- A lista começa de segunda a sexta. Não entra no preço.

alter table public.shop_settings
  add column business_days smallint[] not null default '{1,2,3,4,5}';

alter table public.shop_settings
  add constraint shop_settings_business_days_set
  check (
    cardinality(business_days) between 1 and 7
    and business_days <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]
  );

comment on column public.shop_settings.business_days is
  'Dias em que a impressão e a margem contam. 1 é segunda e 7 é domingo. Começa de segunda a sexta.';

comment on column public.shop_settings.delivery_minimum_days is
  'Dias de margem, em dias úteis, somados depois da impressão. Começa em 1.';

comment on column public.shop_settings.print_hours_per_day is
  'Horas de impressão contadas em cada dia útil. Começa em 8.';
