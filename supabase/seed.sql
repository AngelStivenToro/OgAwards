-- OG AWARDS · Datos iniciales (generado desde lib/awards-data.ts)
-- Idempotente: actualiza si ya existen.

insert into public.rooms (code) values ('OG-2026') on conflict do nothing;

insert into public.categories (id, room, position, tag, title, subtitle, emoji) values
  ('cat-momento', 'OG-2026', 1, 'MOMENTO', 'Momento Más Épico del Año', 'Ese instante que todavía sale en todas las conversaciones del grupo', '🎬'),
  ('cat-chiste', 'OG-2026', 2, 'CHISTE', 'Frase o Chiste Inmortal del Chat', 'Palabras legendarias que pasaron directo a stickers y memes', '😂'),
  ('cat-evento', 'OG-2026', 3, 'EVENTO', 'Mejor Evento o Salida Legendaria', 'La reunión que subió la vara para el próximo año', '🪩'),
  ('cat-personaje', 'OG-2026', 4, 'PERSONAJE', 'El Rey o Reina del After', 'Quien mantiene el ánimo arriba cuando todos ya piden taxi', '👑')
on conflict (id) do update set position = excluded.position, tag = excluded.tag, title = excluded.title,
  subtitle = excluded.subtitle, emoji = excluded.emoji;

insert into public.nominees (id, category_id, key_label, shape, title, protagonist, context) values
  ('nom-apagon', 'cat-momento', 'A', 'triangle', 'El apagón en la finca con karaoke a capela', 'La Crew Completa', 'Sin luz por 3 horas y nadie soltó el micrófono improvisado.'),
  ('nom-uber', 'cat-momento', 'B', 'diamond', 'Uber pedido a otra ciudad por error', 'Mateo R.', 'Miró la app a los 40 minutos y ya iba por autopista.'),
  ('nom-chilena', 'cat-momento', 'C', 'circle', 'Gol de chilena en chanclas a las 2 AM', 'Sebas V.', 'Nadie sabe cómo no se rompió un tobillo, pero fue golazo.'),
  ('nom-pastel', 'cat-momento', 'D', 'square', 'Entrada triunfal con pastel directo al suelo', 'Camila G.', 'Sobrevivió el centro y nos lo comimos con cuchara igual.'),
  ('nom-atajo', 'cat-chiste', 'A', 'triangle', '"Tranquilos, yo conozco un atajo sin tráfico"', 'Lucas M.', 'Terminamos en una trocha sin señal durante dos horas.'),
  ('nom-cerveza', 'cat-chiste', 'B', 'diamond', '"Solo vamos por una cerveza y nos devolvemos"', 'Valen P.', 'Desayunamos caldo a las 7:00 de la mañana.'),
  ('nom-audio', 'cat-chiste', 'C', 'circle', '"No hace falta borrar ese audio"', 'Santi D.', 'Hoy es el tono de llamada oficial de medio grupo.'),
  ('nom-pica', 'cat-chiste', 'D', 'square', '"Confía en mí, esa salsa no pica nada"', 'Dani T.', 'Se gastaron dos litros de leche intentando sobrevivir.'),
  ('nom-viaje', 'cat-evento', 'A', 'triangle', 'El viaje improvisado sin reservación', 'Comité del Caos', 'Planeado un viernes a medianoche, ejecutado a las 6 AM.'),
  ('nom-juicio', 'cat-evento', 'B', 'diamond', 'Noche de juegos que terminó en juicio oral', 'Casa de Sofi', 'Alguien escondió cartas y casi rompe diez años de amistad.'),
  ('nom-asado', 'cat-evento', 'C', 'circle', 'Asado épico bajo tormenta eléctrica', 'Los Parrilleros', 'Sosteniendo una carpa entre cuatro mientras salía la carne.'),
  ('nom-terraza', 'cat-evento', 'D', 'square', 'Año Nuevo en la terraza hasta el amanecer', 'Todos los OG', 'Premiación falsa de las 4 AM que originó esta app.'),
  ('nom-sofi', 'cat-personaje', 'A', 'triangle', 'Sofi "Batería Infinita"', 'Sofi L.', '0% sueño, 100% energía y siempre con otra ronda lista.'),
  ('nom-mateo', 'cat-personaje', 'B', 'diamond', 'Mateo "El Desaparecido"', 'Mateo R.', 'Se pierde 40 minutos y reaparece con empanadas para todos.'),
  ('nom-lucas', 'cat-personaje', 'C', 'circle', 'Lucas "DJ de Emergencia"', 'Lucas M.', 'No suelta el auxiliar ni aunque el parlante esté al 2%.'),
  ('nom-valen', 'cat-personaje', 'D', 'square', 'Valen "Evidencia en 4K"', 'Valen P.', 'Tiene guardado cada video comprometedor desde 2021.')
on conflict (id) do update set key_label = excluded.key_label, shape = excluded.shape, title = excluded.title,
  protagonist = excluded.protagonist, context = excluded.context;
