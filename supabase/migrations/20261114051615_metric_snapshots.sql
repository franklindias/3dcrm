-- Leitura guardada de alcance, engajamento, seguidores e resultado de anúncio.
-- A tela lê esta tabela. Quem busca a Zernio é a função zernio.

create table public.metric_snapshots (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  account_kind text not null,
  external_id text not null,
  label text not null,
  reach integer,
  engagement integer,
  followers integer,
  spend_centavos bigint,
  results numeric,
  measured_at timestamptz not null default now(),
  constraint metric_snapshots_kind_ok check (kind in ('post', 'followers', 'ads')),
  constraint metric_snapshots_account_kind_ok check (
    account_kind in ('instagram', 'tiktok', 'metaads', 'tiktokads')
  ),
  constraint metric_snapshots_external_id_ok check (char_length(external_id) between 1 and 200),
  constraint metric_snapshots_label_ok check (char_length(btrim(label)) between 1 and 180),
  constraint metric_snapshots_reach_ok check (reach is null or reach >= 0),
  constraint metric_snapshots_engagement_ok check (engagement is null or engagement >= 0),
  constraint metric_snapshots_followers_ok check (followers is null or followers >= 0),
  constraint metric_snapshots_spend_ok check (spend_centavos is null or spend_centavos >= 0),
  constraint metric_snapshots_results_ok check (results is null or results >= 0),
  constraint metric_snapshots_shape_ok check (
    (
      kind = 'followers'
      and account_kind in ('instagram', 'tiktok')
      and followers is not null
    )
    or (
      kind = 'post'
      and account_kind in ('instagram', 'tiktok')
      and (reach is not null or engagement is not null)
    )
    or (
      kind = 'ads'
      and account_kind in ('metaads', 'tiktokads')
      and (spend_centavos is not null or results is not null)
    )
  ),
  constraint metric_snapshots_owner_subject_unique unique (owner_id, kind, external_id)
);

comment on table public.metric_snapshots is
  'MetricSnapshot. Números já guardados. Gasto em centavos. A tela não chama a Zernio.';

comment on column public.metric_snapshots.spend_centavos is 'Gasto do anúncio em centavos.';
comment on column public.metric_snapshots.results is 'Resultado do anúncio, como a Zernio devolveu as conversões.';

create index metric_snapshots_owner_measured_idx
  on public.metric_snapshots (owner_id, measured_at desc);

alter table public.metric_snapshots enable row level security;
alter table public.metric_snapshots force row level security;

create policy metric_snapshots_select
  on public.metric_snapshots
  for select
  to authenticated
  using ((select auth.uid()) = owner_id);

revoke all on table public.metric_snapshots from public, anon, authenticated;
revoke all on sequence public.metric_snapshots_id_seq from public, anon, authenticated;

grant select on table public.metric_snapshots to authenticated;
grant select, insert, update, delete on table public.metric_snapshots to service_role;
grant usage, select on sequence public.metric_snapshots_id_seq to service_role;
