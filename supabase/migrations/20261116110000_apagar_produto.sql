-- Apaga o produto só sem histórico e com a prateleira em zero.
-- Pedido, orçamento e reposição guardam o vínculo; nesses casos arquive.

create or replace function public.delete_product(p_product_id bigint)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_quantity integer;
  v_paths text[];
begin
  if v_owner is null then
    raise exception 'Entre de novo para lançar.';
  end if;

  if not exists (
    select 1
    from public.products
    where id = p_product_id
      and owner_id = v_owner
  ) then
    raise exception 'Escolha um produto da loja.';
  end if;

  select quantity
  into v_quantity
  from public.shelf_stock
  where product_id = p_product_id
    and owner_id = v_owner
  for update;

  if coalesce(v_quantity, 0) <> 0 then
    raise exception 'A prateleira precisa estar em zero para apagar.';
  end if;

  if exists (
    select 1
    from public.order_items
    where product_id = p_product_id
      and owner_id = v_owner
  ) or exists (
    select 1
    from public.quote_items
    where product_id = p_product_id
      and owner_id = v_owner
  ) or exists (
    select 1
    from public.replenishments
    where product_id = p_product_id
      and owner_id = v_owner
  ) then
    raise exception 'Esse produto já entrou em pedido, orçamento ou reposição. Arquive em vez de apagar.';
  end if;

  select coalesce(array_agg(storage_path), '{}')
  into v_paths
  from public.product_files
  where product_id = p_product_id
    and owner_id = v_owner;

  delete from public.products
  where id = p_product_id
    and owner_id = v_owner;

  if not found then
    raise exception 'Não foi possível apagar o produto.';
  end if;

  return jsonb_build_object('storagePaths', to_jsonb(v_paths));
end;
$$;

revoke all on function public.delete_product(bigint) from public, anon;
grant execute on function public.delete_product(bigint) to authenticated;
