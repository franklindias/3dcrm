alter table public.shop_settings
  add column if not exists zernio_profile_id text;

create table public.social_accounts (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  zernio_account_id text not null,
  display_name text not null,
  connected_at timestamptz not null default now(),
  constraint social_accounts_kind_ok check (
    kind in ('instagram', 'tiktok', 'metaads', 'tiktokads')
  ),
  constraint social_accounts_owner_kind_unique unique (owner_id, kind)
);

create table public.social_posts (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users (id) on delete cascade,
  body text not null,
  networks text[] not null,
  media_path text not null,
  scheduled_for timestamptz,
  status text not null,
  zernio_post_id text,
  created_at timestamptz not null default now(),
  constraint social_posts_networks_ok check (
    cardinality(networks) > 0
    and networks <@ array['instagram', 'tiktok']::text[]
  ),
  constraint social_posts_status_ok check (
    status in ('scheduled', 'published', 'partial', 'failed')
  )
);

create index social_posts_owner_created_idx on public.social_posts (owner_id, created_at desc);

alter table public.social_accounts enable row level security;
alter table public.social_accounts force row level security;
alter table public.social_posts enable row level security;
alter table public.social_posts force row level security;

create policy social_accounts_select
  on public.social_accounts
  for select
  to authenticated
  using ((select auth.uid()) = owner_id);

create policy social_posts_select
  on public.social_posts
  for select
  to authenticated
  using ((select auth.uid()) = owner_id);

revoke all on table public.social_accounts from public, anon, authenticated;
revoke all on table public.social_posts from public, anon, authenticated;

grant select on table public.social_accounts to authenticated;
grant select on table public.social_posts to authenticated;

grant select, insert, update, delete on table public.social_accounts to service_role;
grant select, insert, update, delete on table public.social_posts to service_role;

grant usage, select on sequence public.social_accounts_id_seq to service_role;
grant usage, select on sequence public.social_posts_id_seq to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'social-media',
  'social-media',
  true,
  52428800,
  array[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'video/mp4',
    'video/quicktime',
    'video/webm'
  ]
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy social_media_insert
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'social-media'
    and owner = (select auth.uid())
    and coalesce((storage.foldername(name))[1], '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and name !~ '\.\.'
  );

create policy social_media_read_own
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'social-media'
    and owner = (select auth.uid())
  );
