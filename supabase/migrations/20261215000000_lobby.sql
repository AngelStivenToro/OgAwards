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
