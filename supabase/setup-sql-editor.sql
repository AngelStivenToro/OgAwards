-- OG AWARDS 2026 · INSTALACIÓN COMPLETA PARA EL SQL EDITOR DE SUPABASE
-- Generado a partir de supabase/migrations/*.sql + supabase/seed.sql (no editar a mano).
-- Uso: Supabase → SQL Editor → New query → pega todo → Run. Se puede correr varias veces.
-- ATENCIÓN: borra las tablas de la edición 2025 (users, awards, nominees, votes).

-- ═════════════════════════════════════════════════════════════════════
-- supabase/migrations/20261214000000_drop_og2025.sql
-- ═════════════════════════════════════════════════════════════════════
-- OG AWARDS · Elimina el esquema de la edición 2025 (users, awards, nominees, votes)
--
-- Sus tablas nominees y votes chocan con las de 2026. Solo borra las tablas si
-- todavía tienen la forma de 2025, así que es seguro volver a correrla.
-- (Copia de los datos tomada antes de borrar: backups/og2025/*.json, fuera de git.)

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'votes' and column_name = 'rankings'
  ) then
    drop table public.votes cascade;
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'nominees' and column_name = 'award_id'
  ) then
    drop table public.nominees cascade;
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'awards' and column_name = 'category'
  ) then
    drop table public.awards cascade;
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'users' and column_name = 'has_voted'
  ) then
    drop table public.users cascade;
  end if;
end $$;

-- ═════════════════════════════════════════════════════════════════════
-- supabase/migrations/20261215000000_lobby.sql
-- ═════════════════════════════════════════════════════════════════════
-- OG AWARDS · Esquema de Supabase
-- Pégalo en Supabase → SQL Editor → Run. Es idempotente (se puede correr varias veces).

-- 1) Tabla de registros de jugadores
create table if not exists public.players (
  id          uuid primary key,
  room        text not null,
  name        text not null check (char_length(name) between 2 and 24),
  avatar_url  text,
  created_at  timestamptz not null default now()
);

create index if not exists players_room_idx on public.players (room, created_at);

alter table public.players enable row level security;

drop policy if exists "players_select_public" on public.players;
create policy "players_select_public" on public.players
  for select to anon, authenticated using (true);

drop policy if exists "players_insert_public" on public.players;
create policy "players_insert_public" on public.players
  for insert to anon, authenticated with check (true);

-- 2) Bucket público para las fotos (máx 2 MB, solo imágenes)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "avatars_upload_public" on storage.objects;
create policy "avatars_upload_public" on storage.objects
  for insert to anon, authenticated with check (bucket_id = 'avatars');

-- Nota: la presencia en vivo (quién entra / sale) usa Supabase Realtime
-- Presence, que no necesita tablas. Viene habilitado por defecto.

-- ═════════════════════════════════════════════════════════════════════
-- supabase/migrations/20261215000100_awards.sql
-- ═════════════════════════════════════════════════════════════════════
-- OG AWARDS · Gala: salas, categorías, nominaciones, votos y archivos multimedia
--
-- Modelo de permisos:
--   · Lectura pública (anon) de todo lo que se muestra en pantalla.
--   · Invitados (anon) solo pueden registrarse (tabla players) y votar.
--   · Crear/editar categorías, nominaciones, salas y subir archivos requiere
--     un usuario autenticado (el anfitrión), creado en Supabase → Authentication.

-- ---------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------
do $$ begin
  create type public.gala_phase as enum ('lobby', 'presentando', 'votando', 'revelado', 'recuento');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.category_tag as enum ('MOMENTO', 'CHISTE', 'EVENTO', 'PERSONAJE');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.nominee_shape as enum ('triangle', 'diamond', 'circle', 'square');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.media_kind as enum ('image', 'audio', 'song', 'video');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- Salas (estado en vivo de la gala)
-- ---------------------------------------------------------------------------
create table if not exists public.rooms (
  code                 text primary key,
  name                 text not null default 'OG AWARDS',
  phase                public.gala_phase not null default 'lobby',
  current_category_id  text,
  voting_seconds       int not null default 25 check (voting_seconds between 5 and 600),
  phase_started_at     timestamptz not null default now(),
  created_at           timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Archivos multimedia (imágenes, audios, canciones, videos)
-- El binario vive en el bucket "media"; aquí van sus metadatos.
-- ---------------------------------------------------------------------------
create table if not exists public.media (
  id                uuid primary key default gen_random_uuid(),
  room              text not null references public.rooms (code) on delete cascade,
  kind              public.media_kind not null,
  title             text not null,
  artist            text,                                -- para canciones
  storage_path      text not null unique,                -- ruta dentro del bucket "media"
  mime_type         text not null,
  size_bytes        bigint check (size_bytes >= 0),
  duration_seconds  numeric(8, 2) check (duration_seconds >= 0),
  width             int,
  height            int,
  created_at        timestamptz not null default now()
);
create index if not exists media_room_kind_idx on public.media (room, kind);

-- ---------------------------------------------------------------------------
-- Categorías
-- ---------------------------------------------------------------------------
create table if not exists public.categories (
  id              text primary key default gen_random_uuid()::text,
  room            text not null references public.rooms (code) on delete cascade,
  position        int not null,
  tag             public.category_tag not null,
  title           text not null,
  subtitle        text not null default '',
  emoji           text not null default '🏆',
  cover_media_id  uuid references public.media (id) on delete set null,  -- imagen de portada
  intro_media_id  uuid references public.media (id) on delete set null,  -- canción / audio de entrada
  created_at      timestamptz not null default now(),
  unique (room, position) deferrable initially deferred
);

do $$ begin
  alter table public.rooms
    add constraint rooms_current_category_fk
    foreign key (current_category_id) references public.categories (id) on delete set null;
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- Nominaciones
-- ---------------------------------------------------------------------------
create table if not exists public.nominees (
  id           text primary key default gen_random_uuid()::text,
  category_id  text not null references public.categories (id) on delete cascade,
  key_label    char(1) not null check (key_label in ('A', 'B', 'C', 'D')),
  shape        public.nominee_shape not null,
  title        text not null,
  protagonist  text not null default '',
  context      text not null default '',
  media_id     uuid references public.media (id) on delete set null,  -- foto / audio / clip del momento
  created_at   timestamptz not null default now(),
  unique (category_id, key_label)
);

-- ---------------------------------------------------------------------------
-- Votos (un voto por jugador y categoría)
-- ---------------------------------------------------------------------------
create table if not exists public.votes (
  id           bigint generated always as identity primary key,
  category_id  text not null references public.categories (id) on delete cascade,
  nominee_id   text not null references public.nominees (id) on delete cascade,
  player_id    uuid not null references public.players (id) on delete cascade,
  created_at   timestamptz not null default now(),
  unique (category_id, player_id)
);
create index if not exists votes_nominee_idx on public.votes (nominee_id);

-- El nominado debe pertenecer a la categoría votada
create or replace function public.check_vote_nominee()
returns trigger language plpgsql as $$
begin
  if not exists (
    select 1 from public.nominees n
    where n.id = new.nominee_id and n.category_id = new.category_id
  ) then
    raise exception 'El nominado no pertenece a esta categoría';
  end if;
  return new;
end $$;

drop trigger if exists votes_check_nominee on public.votes;
create trigger votes_check_nominee
  before insert or update on public.votes
  for each row execute function public.check_vote_nominee();

-- Conteo de votos listo para la pantalla
create or replace view public.nominee_vote_counts
with (security_invoker = true) as
select n.category_id, n.id as nominee_id, count(v.id)::int as votes
from public.nominees n
left join public.votes v on v.nominee_id = n.id
group by n.category_id, n.id;

-- players ya existe (migración del lobby): la ligamos a rooms
insert into public.rooms (code) values ('OG-2026') on conflict do nothing;
insert into public.rooms (code)
  select distinct room from public.players on conflict do nothing;
do $$ begin
  alter table public.players
    add constraint players_room_fk foreign key (room) references public.rooms (code) on delete cascade;
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.rooms      enable row level security;
alter table public.media      enable row level security;
alter table public.categories enable row level security;
alter table public.nominees   enable row level security;
alter table public.votes      enable row level security;

do $$
declare t text;
begin
  foreach t in array array['rooms', 'media', 'categories', 'nominees', 'votes'] loop
    execute format('drop policy if exists "%1$s_select_public" on public.%1$I', t);
    execute format('create policy "%1$s_select_public" on public.%1$I for select to anon, authenticated using (true)', t);
  end loop;

  -- Solo el anfitrión (autenticado) administra el contenido de la gala
  foreach t in array array['rooms', 'media', 'categories', 'nominees'] loop
    execute format('drop policy if exists "%1$s_write_host" on public.%1$I', t);
    execute format('create policy "%1$s_write_host" on public.%1$I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

-- Invitados: pueden votar solo mientras la categoría está en votación
drop policy if exists "votes_insert_public" on public.votes;
create policy "votes_insert_public" on public.votes
  for insert to anon, authenticated
  with check (
    exists (
      select 1 from public.categories c
      join public.rooms r on r.code = c.room
      where c.id = category_id and r.phase = 'votando' and r.current_category_id = c.id
    )
  );

drop policy if exists "votes_delete_host" on public.votes;
create policy "votes_delete_host" on public.votes for delete to authenticated using (true);

drop policy if exists "players_delete_host" on public.players;
create policy "players_delete_host" on public.players for delete to authenticated using (true);

-- ---------------------------------------------------------------------------
-- Storage: bucket "media" (público para lectura, escritura solo anfitrión)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'media', 'media', true, 52428800,  -- 50 MB
  array[
    'image/webp', 'image/jpeg', 'image/png', 'image/gif', 'image/avif',
    'audio/mpeg', 'audio/mp4', 'audio/aac', 'audio/ogg', 'audio/wav', 'audio/webm', 'audio/x-m4a',
    'video/mp4', 'video/webm'
  ]
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "media_write_host" on storage.objects;
create policy "media_write_host" on storage.objects
  for all to authenticated
  using (bucket_id = 'media')
  with check (bucket_id = 'media');

-- ---------------------------------------------------------------------------
-- Realtime: la pantalla y los celulares escuchan cambios en vivo
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['rooms', 'categories', 'nominees', 'votes', 'players', 'media'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;

-- ═════════════════════════════════════════════════════════════════════
-- supabase/migrations/20261219000000_media_top3.sql
-- ═════════════════════════════════════════════════════════════════════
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

-- ═════════════════════════════════════════════════════════════════════
-- supabase/migrations/20261220000000_admins_more_nominees.sql
-- ═════════════════════════════════════════════════════════════════════
-- OG AWARDS · Administradores y categorías con más de 4 nominaciones
--
--  · Solo los usuarios en public.admins pueden crear/editar categorías,
--    nominaciones, salas y archivos (antes bastaba con tener cuenta, y
--    Supabase permite registrarse a cualquiera por defecto).
--  · El primer usuario que reclame el rol (claim_first_admin) queda como admin.
--    Después, solo un admin puede agregar a otros (insert en public.admins).
--  · Las nominaciones pueden ir de A a Z (antes solo A–D).
--
-- Idempotente: se puede correr varias veces.

-- ---------------------------------------------------------------------------
-- 1) Más nominaciones por categoría
-- ---------------------------------------------------------------------------
alter table public.nominees drop constraint if exists nominees_key_label_check;
do $$ begin
  alter table public.nominees
    add constraint nominees_key_label_letter check (key_label ~ '^[A-Z]$');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- 2) Administradores
-- ---------------------------------------------------------------------------
create table if not exists public.admins (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now()
);
alter table public.admins enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from admins where user_id = auth.uid());
$$;

create or replace function public.has_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from admins);
$$;

-- El primer usuario autenticado que lo llame se vuelve admin.
create or replace function public.claim_first_admin()
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Inicia sesión primero';
  end if;
  lock table admins in exclusive mode;
  if exists (select 1 from admins) then
    return exists (select 1 from admins where user_id = auth.uid());
  end if;
  insert into admins (user_id) values (auth.uid());
  return true;
end $$;

revoke all on function public.is_admin() from public;
revoke all on function public.has_admin() from public;
revoke all on function public.claim_first_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.has_admin() to anon, authenticated;
grant execute on function public.claim_first_admin() to authenticated;

drop policy if exists "admins_select" on public.admins;
create policy "admins_select" on public.admins
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists "admins_write" on public.admins;
create policy "admins_write" on public.admins
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- 3) Escritura solo para admins (antes: cualquier usuario autenticado)
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['rooms', 'media', 'categories', 'nominees', 'nominee_media'] loop
    execute format('drop policy if exists "%1$s_write_host" on public.%1$I', t);
    execute format(
      'create policy "%1$s_write_host" on public.%1$I for all to authenticated using (public.is_admin()) with check (public.is_admin())',
      t
    );
  end loop;
end $$;

drop policy if exists "votes_delete_host" on public.votes;
create policy "votes_delete_host" on public.votes
  for delete to authenticated using (public.is_admin());

drop policy if exists "players_delete_host" on public.players;
create policy "players_delete_host" on public.players
  for delete to authenticated using (public.is_admin());

drop policy if exists "media_write_host" on storage.objects;
create policy "media_write_host" on storage.objects
  for all to authenticated
  using (bucket_id = 'media' and public.is_admin())
  with check (bucket_id = 'media' and public.is_admin());

-- ═════════════════════════════════════════════════════════════════════
-- supabase/migrations/20261221000000_live_control.sql
-- ═════════════════════════════════════════════════════════════════════
-- OG AWARDS · Control en vivo de la gala
--
--  · rooms.spotlight_nominee_id: el nominado que la TV muestra en grande
--    (con sus fotos, canciones y videos) mientras se presenta la categoría.
--  · phase_started_at lo pone la base (hora del servidor) cada vez que cambia
--    la fase o la categoría: así la cuenta regresiva es igual en todas partes.
--  · server_now(): hora del servidor, para corregir relojes desfasados.
--  · reset_gala(): borra los votos de la sala y vuelve a la sala de espera.
--
-- Idempotente: se puede correr varias veces.

alter table public.rooms
  add column if not exists spotlight_nominee_id text
  references public.nominees (id) on delete set null;

create or replace function public.rooms_touch_phase()
returns trigger
language plpgsql
as $$
begin
  if new.phase is distinct from old.phase
     or new.current_category_id is distinct from old.current_category_id then
    new.phase_started_at := now();
  end if;
  return new;
end $$;

drop trigger if exists rooms_touch_phase on public.rooms;
create trigger rooms_touch_phase
  before update on public.rooms
  for each row execute function public.rooms_touch_phase();

create or replace function public.server_now()
returns timestamptz
language sql
stable
as $$ select now() $$;

grant execute on function public.server_now() to anon, authenticated;

create or replace function public.reset_gala(p_room text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not is_admin() then
    raise exception 'Solo el admin puede reiniciar la gala';
  end if;
  delete from votes v using categories c
  where c.id = v.category_id and c.room = p_room;
  update rooms
  set phase = 'lobby', current_category_id = null, spotlight_nominee_id = null
  where code = p_room;
end $$;

revoke all on function public.reset_gala(text) from public;
grant execute on function public.reset_gala(text) to authenticated;

-- Que la API reconozca la columna y las funciones nuevas de inmediato
notify pgrst, 'reload schema';

-- ═════════════════════════════════════════════════════════════════════
-- supabase/migrations/20261222000000_tributo.sql
-- ═════════════════════════════════════════════════════════════════════
-- OG AWARDS · Fase de tributo en memoria de Gañán
--
--  · Nueva fase "tributo": va después de la sala de espera y antes de la
--    primera categoría. La TV y los celulares muestran un homenaje.
--  · El admin puede cambiar el nombre, el mensaje y la foto del homenaje.
--
-- Idempotente: se puede correr varias veces.

alter type public.gala_phase add value if not exists 'tributo' after 'lobby';

alter table public.rooms
  add column if not exists tribute_name text not null default 'Gañán';

alter table public.rooms
  add column if not exists tribute_message text not null
  default 'Gracias por cada risa, cada farra y cada historia. Esta gala también es tuya. Siempre serás parte de los OG.';

alter table public.rooms
  add column if not exists tribute_media_id uuid
  references public.media (id) on delete set null;

-- Que la API reconozca las columnas nuevas de inmediato
notify pgrst, 'reload schema';

-- ═════════════════════════════════════════════════════════════════════
-- supabase/seed.sql
-- ═════════════════════════════════════════════════════════════════════
-- OG AWARDS 2026 · Categorías y nominaciones
--
-- Idempotente y no destructivo: solo crea lo que falta. Si el admin edita una
-- categoría o nominación desde /admin, volver a correr este seed NO la pisa.

insert into public.rooms (code) values ('OG-2026') on conflict do nothing;

-- Quita las categorías de ejemplo de la versión anterior (y sus nominaciones)
delete from public.categories
where id in ('cat-momento', 'cat-chiste', 'cat-evento', 'cat-personaje');

-- Crea la categoría (al final de la lista) y sus nominaciones A, B, C...
create or replace function pg_temp.seed_category(
  p_id text, p_tag text, p_title text, p_emoji text, p_nominees text[]
) returns void language plpgsql as $$
declare
  shapes public.nominee_shape[] := array['triangle', 'diamond', 'circle', 'square'];
  i int;
  letter text;
begin
  insert into public.categories (id, room, position, tag, title, emoji)
  select p_id, 'OG-2026', coalesce(max(position), 0) + 1, p_tag, p_title, p_emoji
  from public.categories where room = 'OG-2026'
  on conflict (id) do nothing;

  for i in 1 .. coalesce(array_length(p_nominees, 1), 0) loop
    letter := chr(64 + i);
    insert into public.nominees (id, category_id, key_label, shape, title)
    values (p_id || '-' || lower(letter), p_id, letter, shapes[1 + (i - 1) % 4], p_nominees[i])
    on conflict do nothing;
  end loop;
end $$;

select pg_temp.seed_category('cat-sesion', 'SESIÓN', 'Sesión del año', '🎙️', array[
  'Grabación de videoclip', 'Happy Chocolate', 'Golf', 'Museo sin Andrea',
  'Farra con Andrea', 'Sesión con Camilo y Barreto', 'Los power points']);

select pg_temp.seed_category('cat-compra', 'COMPRA', 'Compra del año', '🛒', array[
  'Sony a6400', 'Motos', 'GTA 6', 'Piano midi', 'Máquina de tatuar']);

select pg_temp.seed_category('cat-verso', 'VERSO', 'Verso del año', '🎤', array[]::text[]);

select pg_temp.seed_category('cat-farra', 'FARRA', 'Farra del año', '🪩', array[
  'Farra con Andrea', 'Chiva', 'Halloween', 'Ghostmane']);

select pg_temp.seed_category('cat-cameo', 'CAMEO', 'Cameo del año', '🌟', array[
  'Chino Vopi', 'Chino de Ninco', 'Olivera', 'Venezolana de farra Vopi',
  'Sneider', 'Valeskaa', 'Vanessa de Ninco y Johan']);

select pg_temp.seed_category('cat-salida', 'SALIDA', 'Salida del año', '🚐', array[
  'Villeta', 'Piscilago', 'Pueblo fantasma']);

select pg_temp.seed_category('cat-objeto', 'OBJETO', 'Objeto random del año', '🍌', array[
  'Cuidado se cae banana', 'Cigarros sin trauma', 'Hijos solteros', 'Poker',
  'Llavero de Valeskaa', 'Gafas rojas', 'Varita de corazones', 'Sabana Halloween',
  'Soplete villeta']);

select pg_temp.seed_category('cat-prenda', 'PRENDA', 'Prenda del año', '🧢', array[
  'Buso rick and morty', 'Gorro Vopi', 'Los bad bu', 'Cadena púa', 'Los boxer de las']);

select pg_temp.seed_category('cat-clip', 'CLIP', 'Clip del año', '🎬', array[
  'Whisper challeng', 'Galletas de mariguana', 'Ninco Down', 'El chino agadeche',
  'Vopi furro', 'Moto de tres', 'No te suicides', 'Valeska', 'Toro tatúa',
  'Soplando perico Vopi']);

select pg_temp.seed_category('cat-foto-random', 'FOTO', 'Foto random', '📸', array[
  'Toro fumeta', 'Ninco neutron', 'Vopi lips', 'Ninco emo', 'Vopi clona',
  'Selección de boxer', 'Vopi manita']);

select pg_temp.seed_category('cat-mejor-foto', 'FOTO', 'Mejor foto', '🖼️', array[
  'Ninco pueblo fantasma', 'Vopi auto tatuaje', 'Toro torre colpatria',
  'Ninco grabado gafas Zoe', 'Ninco y Vopi cigarro vuelta',
  'Ninco cigarro toro villeta', 'Johan fumeta mensajero']);

select pg_temp.seed_category('cat-tema', 'TEMA', 'Tema del año', '🎵', array[
  'Nos vemos en España', 'La luna y el mago', 'C. C', 'YKT']);

select pg_temp.seed_category('cat-chiste-ano', 'CHISTE', 'Chiste del año', '😂', array[
  'Y le baja', 'Vopi te repite', 'La sesión con Tula', '2 falanges', 'Hijo de Cintia']);

select pg_temp.seed_category('cat-meada', 'MEADA', 'La meada del año', '🚽', array[
  'Toro', 'Ninco', 'Vopi']);

select pg_temp.seed_category('cat-sleeping', 'SLEEPING', 'Slepping del año', '😴', array[
  'Toro', 'Ninco', 'Vopi']);

select pg_temp.seed_category('cat-lore', 'LORE', 'Lore del año', '📜', array[
  'Karen Español embarazada', 'La Karen XD', 'Cintia se lo dejan adentro', 'Valeska',
  'Morronga', 'Zendaya', 'Vopi nos culpa de drogetas']);

select pg_temp.seed_category('cat-borrachera', 'BORRACHERA', 'Borrachera del año', '🍾', array[
  'Sesión con Tula sin Tula', 'Happy chocolate', 'Vopi parte botella del bar',
  'La farra con Andrea']);

select pg_temp.seed_category('cat-tatuaje', 'TATUAJE', 'Tatuaje del año', '🖋️', array[
  'Mano vopi', 'Chancletas de Ninco', 'Lil peep Tatto by Toro']);

select pg_temp.seed_category('cat-ingles', 'INGLÉS', 'Palabra inglés del año', '🇬🇧', array[
  'Queef', 'Same', 'However']);

select pg_temp.seed_category('cat-papiada', 'PAPIADA', 'Papiada del año', '💀', array[
  'Sneider pincho', 'Taxi de Ninco', 'Sofía a Camilo']);
