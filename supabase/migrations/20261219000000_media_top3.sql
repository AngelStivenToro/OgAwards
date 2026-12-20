-- OG AWARDS · Multimedia por nominación + votación Top 3 ponderada
--
--  · Cada nominación puede tener varios archivos (imágenes, canciones, audios,
--    videos) en orden, vía la tabla nominee_media.
--  · Cada jugador vota un Top 3 por categoría: 1.º = 3 pts, 2.º = 2 pts, 3.º = 1 pt.
--    Se envía todo junto con la función submit_top3 (reemplaza el voto anterior).
--  · Las categorías ya no están limitadas a 4 etiquetas fijas (tag es texto libre).
--
-- Idempotente: se puede correr varias veces.

-- ---------------------------------------------------------------------------
-- 1) Categorías: etiqueta libre
-- ---------------------------------------------------------------------------
alter table public.categories alter column tag type text using tag::text;
alter table public.categories alter column tag set default 'GENERAL';
do $$ begin
  alter table public.categories
    add constraint categories_tag_len check (char_length(tag) between 1 and 24);
exception when duplicate_object then null; end $$;
drop type if exists public.category_tag;

-- ---------------------------------------------------------------------------
-- 2) Multimedia por nominación (muchos archivos, ordenados)
-- ---------------------------------------------------------------------------
create table if not exists public.nominee_media (
  nominee_id  text not null references public.nominees (id) on delete cascade,
  media_id    uuid not null references public.media (id) on delete cascade,
  position    int  not null default 0,
  caption     text,
  created_at  timestamptz not null default now(),
  primary key (nominee_id, media_id)
);
create index if not exists nominee_media_order_idx on public.nominee_media (nominee_id, position);

-- Pasar el archivo único que existía (nominees.media_id) a la nueva tabla
do $$ begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'nominees' and column_name = 'media_id'
  ) then
    insert into public.nominee_media (nominee_id, media_id, position)
      select id, media_id, 0 from public.nominees where media_id is not null
      on conflict do nothing;
    alter table public.nominees drop column media_id;
  end if;
end $$;

alter table public.nominee_media enable row level security;
drop policy if exists "nominee_media_select_public" on public.nominee_media;
create policy "nominee_media_select_public" on public.nominee_media
  for select to anon, authenticated using (true);
drop policy if exists "nominee_media_write_host" on public.nominee_media;
create policy "nominee_media_write_host" on public.nominee_media
  for all to authenticated using (true) with check (true);

-- ---------------------------------------------------------------------------
-- 3) Votos Top 3
-- ---------------------------------------------------------------------------
alter table public.votes add column if not exists rank smallint not null default 1;
do $$ begin
  alter table public.votes add constraint votes_rank_range check (rank between 1 and 3);
exception when duplicate_object then null; end $$;

alter table public.votes
  add column if not exists points smallint generated always as ((4 - rank)::smallint) stored;

-- Antes: 1 voto por jugador y categoría. Ahora: 1 nominado por puesto,
-- y el mismo nominado no puede repetirse en el Top 3 del jugador.
alter table public.votes drop constraint if exists votes_category_id_player_id_key;
do $$ begin
  alter table public.votes
    add constraint votes_player_rank_key unique (category_id, player_id, rank);
exception when duplicate_object or duplicate_table then null; end $$;
do $$ begin
  alter table public.votes
    add constraint votes_player_nominee_key unique (category_id, player_id, nominee_id);
exception when duplicate_object or duplicate_table then null; end $$;

-- Los invitados ya no insertan directo: todo pasa por submit_top3,
-- que valida fase, sala y nominados en una sola transacción.
drop policy if exists "votes_insert_public" on public.votes;

create or replace function public.submit_top3(
  p_category_id text,
  p_player_id   uuid,
  p_nominee_ids text[]   -- en orden: [1.º, 2.º, 3.º]
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room      text;
  v_available int;
  v_required  int;
  v_valid     int;
begin
  select c.room into v_room
  from categories c
  join rooms r on r.code = c.room
  where c.id = p_category_id
    and r.phase = 'votando'
    and r.current_category_id = c.id;
  if v_room is null then
    raise exception 'La votación de esta categoría no está abierta';
  end if;

  if not exists (select 1 from players where id = p_player_id and room = v_room) then
    raise exception 'El jugador no está registrado en esta sala';
  end if;

  select count(*) into v_available from nominees where category_id = p_category_id;
  v_required := least(3, v_available);

  if coalesce(array_length(p_nominee_ids, 1), 0) <> v_required then
    raise exception 'Debes elegir exactamente % nominados', v_required;
  end if;

  select count(distinct n.id) into v_valid
  from nominees n
  where n.category_id = p_category_id and n.id = any (p_nominee_ids);
  if v_valid <> v_required then
    raise exception 'Nominados repetidos o que no pertenecen a esta categoría';
  end if;

  delete from votes where category_id = p_category_id and player_id = p_player_id;

  insert into votes (category_id, nominee_id, player_id, rank)
  select p_category_id, nid, p_player_id, ord::smallint
  from unnest(p_nominee_ids) with ordinality as t(nid, ord);
end $$;

revoke all on function public.submit_top3(text, uuid, text[]) from public;
grant execute on function public.submit_top3(text, uuid, text[]) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4) Resultados para pantalla / recuento
-- ---------------------------------------------------------------------------
drop view if exists public.nominee_vote_counts;

create or replace view public.nominee_results
with (security_invoker = true) as
select
  n.category_id,
  n.id                                              as nominee_id,
  coalesce(sum(v.points), 0)::int                   as points,
  count(v.id)::int                                  as mentions,
  count(v.id) filter (where v.rank = 1)::int        as first_places,
  count(v.id) filter (where v.rank = 2)::int        as second_places,
  count(v.id) filter (where v.rank = 3)::int        as third_places
from public.nominees n
left join public.votes v on v.nominee_id = n.id
group by n.category_id, n.id;

-- ---------------------------------------------------------------------------
-- 5) Realtime
-- ---------------------------------------------------------------------------
do $$ begin
  alter publication supabase_realtime add table public.nominee_media;
exception when duplicate_object then null; end $$;
