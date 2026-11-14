-- Arquivo .stl ou .3mf do produto, num bucket privado. O pedido não guarda cópia.

create table public.product_files (
  id bigint generated always as identity primary key,
  product_id bigint not null references public.products (id) on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  file_name text not null,
  byte_size bigint not null,
  storage_path text not null,
  created_at timestamptz not null default now(),
  constraint product_files_name_ok check (
    char_length(file_name) between 1 and 180
    and file_name !~ '/'
    and file_name !~ '\\'
    and file_name !~ '\.\.'
    and file_name ~* '\.(stl|3mf)$'
  ),
  constraint product_files_size_ok check (byte_size >= 0 and byte_size <= 52428800),
  constraint product_files_path_ok check (
    split_part(storage_path, '/', 1) = owner_id::text
    and split_part(storage_path, '/', 2) = product_id::text
    and split_part(storage_path, '/', 3) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and split_part(storage_path, '/', 4) = file_name
    and split_part(storage_path, '/', 5) = ''
    and storage_path !~ '\.\.'
  ),
  constraint product_files_path_unique unique (storage_path)
);

comment on table public.product_files is
  'Arquivo .stl ou .3mf do produto. Fica no bucket privado product-files. O pedido não guarda cópia.';
comment on column public.product_files.byte_size is 'Tamanho em bytes, no máximo 50 MB.';
comment on column public.product_files.storage_path is 'Caminho do objeto no bucket product-files.';

create index product_files_owner_id_idx on public.product_files (owner_id);
create index product_files_product_id_idx on public.product_files (product_id);

alter table public.product_files enable row level security;

create policy product_files_select on public.product_files
  for select to authenticated
  using ((select auth.uid()) = owner_id);

create policy product_files_insert on public.product_files
  for insert to authenticated
  with check (
    (select auth.uid()) = owner_id
    and exists (
      select 1
      from public.products
      where id = product_id
        and owner_id = (select auth.uid())
    )
  );

create policy product_files_update on public.product_files
  for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check (
    (select auth.uid()) = owner_id
    and exists (
      select 1
      from public.products
      where id = product_id
        and owner_id = (select auth.uid())
    )
  );

create policy product_files_delete on public.product_files
  for delete to authenticated
  using ((select auth.uid()) = owner_id);

revoke all on table public.product_files from public, anon, authenticated;

grant select, insert, update, delete on table public.product_files to authenticated;
grant select, insert, update, delete on table public.product_files to service_role;

grant usage, select on sequence public.product_files_id_seq to authenticated, service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-files', 'product-files', false, 52428800, null);

create policy product_files_object_insert
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'product-files'
    and owner = (select auth.uid())
    and coalesce((storage.foldername(name))[1], '') = (select auth.uid())::text
    and lower(storage.extension(name)) in ('stl', '3mf')
    and name !~ '\.\.'
  );

create policy product_files_object_select
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'product-files'
    and owner = (select auth.uid())
  );

create policy product_files_object_update
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'product-files'
    and owner = (select auth.uid())
  )
  with check (
    bucket_id = 'product-files'
    and owner = (select auth.uid())
    and coalesce((storage.foldername(name))[1], '') = (select auth.uid())::text
    and lower(storage.extension(name)) in ('stl', '3mf')
    and name !~ '\.\.'
  );

create policy product_files_object_delete
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'product-files'
    and owner = (select auth.uid())
  );
