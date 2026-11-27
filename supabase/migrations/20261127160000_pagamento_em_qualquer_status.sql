-- Pagamento vale em qualquer status do pedido, inclusive rascunho.
-- Devolução continua sendo um valor negativo no mesmo pedido.

drop policy payments_insert_own on public.payments;

create policy payments_insert_own
  on public.payments
  for insert
  to authenticated
  with check (
    (select auth.uid()) = owner_id
    and exists (
      select 1
      from public.orders
      where orders.id = order_id
        and orders.owner_id = (select auth.uid())
    )
  );

comment on table public.payments is
  'Pagamento do pedido, em centavos, em qualquer status. Pix, dinheiro ou cartão. Vários por pedido. Negativo é devolução.';
