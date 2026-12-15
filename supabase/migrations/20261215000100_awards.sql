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
