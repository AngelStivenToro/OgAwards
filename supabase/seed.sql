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
