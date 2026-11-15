-- Data prevista de entrega. Dia de calendário, opcional. Entregue não muda mais.

alter table public.orders
  add column promised_on date;

comment on column public.orders.promised_on is
  'Data prevista de entrega. Dia de calendário, sem hora. Pode ficar vazia. Entregue não altera.';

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
  ) then
    raise exception 'Esse pedido já foi entregue.';
  end if;

  return new;
end;
$$;
