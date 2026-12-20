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
