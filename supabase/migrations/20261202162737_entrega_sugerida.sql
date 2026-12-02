-- Dias mínimos de entrega e horas úteis de impressão por dia.
-- Servem só para sugerir a data prevista. Não entram no preço.

alter table public.shop_settings
  add column delivery_minimum_days integer not null default 1,
  add column print_hours_per_day integer not null default 8;

alter table public.shop_settings
  add constraint shop_settings_delivery_minimum_days_range
  check (delivery_minimum_days >= 0 and delivery_minimum_days <= 60);

alter table public.shop_settings
  add constraint shop_settings_print_hours_per_day_range
  check (print_hours_per_day >= 1 and print_hours_per_day <= 24);

comment on column public.shop_settings.delivery_minimum_days is
  'Dias úteis somados depois da impressão na sugestão de entrega. Começa em 1.';

comment on column public.shop_settings.print_hours_per_day is
  'Horas de impressão contadas em cada dia útil, de segunda a sexta. Começa em 8.';
