-- Mínimo da prateleira. O painel lista a peça quando a quantidade fica abaixo.

alter table public.shelf_stock
  add column minimum integer;

alter table public.shelf_stock
  add constraint shelf_stock_minimum_nonnegative
  check (minimum is null or minimum >= 0);

comment on column public.shelf_stock.minimum is
  'Quantidade mínima. Nulo não entra no painel. Abaixo deste número, a peça aparece.';
