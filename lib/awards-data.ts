export type GalaPhase =
  | "lobby"
  | "tributo"
  | "presentando"
  | "votando"
  | "revelado"
  | "recuento";

export type NomineeShape = "triangle" | "diamond" | "circle" | "square";

export type UserRole = "invitado" | "host";

export interface Nominee {
  id: string;
  keyLabel: "A" | "B" | "C" | "D";
  shape: NomineeShape;
  title: string;
  protagonist: string;
  context: string;
  votes: number;
}

export interface AwardCategory {
  id: string;
  number: number;
  tag: "MOMENTO" | "CHISTE" | "EVENTO" | "PERSONAJE";
  title: string;
  subtitle: string;
  emoji: string;
  nominees: Nominee[];
}

export interface Participant {
  id: string;
  name: string;
  avatar: string;
  role: UserRole;
  isOnline: boolean;
}

export interface UserSession {
  id: string;
  name: string;
  avatar: string;
  role: UserRole;
  roomCode: string;
}

export const DEFAULT_ROOM_CODE = "OG-2026";
export const VOTING_DURATION_SECONDS = 25;

export const AVATAR_OPTIONS = [
  "🏆",
  "🥂",
  "🔥",
  "🎭",
  "👑",
  "🕶️",
  "⚡",
  "🎤",
  "🍕",
  "🪩",
];

export const SHAPE_STYLES: Record<
  NomineeShape,
  {
    badgeBg: string;
    cardBorder: string;
    cardTint: string;
    barColor: string;
    label: string;
  }
> = {
  triangle: {
    badgeBg: "bg-amber-400/20 text-amber-300 border-amber-400/40",
    cardBorder: "hover:border-amber-400/70",
    cardTint: "from-amber-500/18 via-amber-500/5 to-transparent",
    barColor: "from-amber-300 via-yellow-400 to-amber-500",
    label: "Opción A",
  },
  diamond: {
    badgeBg: "bg-rose-400/20 text-rose-300 border-rose-400/40",
    cardBorder: "hover:border-rose-400/70",
    cardTint: "from-rose-500/18 via-rose-500/5 to-transparent",
    barColor: "from-rose-300 via-rose-400 to-amber-400",
    label: "Opción B",
  },
  circle: {
    badgeBg: "bg-sky-400/20 text-sky-300 border-sky-400/40",
    cardBorder: "hover:border-sky-400/70",
    cardTint: "from-sky-500/18 via-sky-500/5 to-transparent",
    barColor: "from-sky-300 via-cyan-400 to-amber-300",
    label: "Opción C",
  },
  square: {
    badgeBg: "bg-emerald-400/20 text-emerald-300 border-emerald-400/40",
    cardBorder: "hover:border-emerald-400/70",
    cardTint: "from-emerald-500/18 via-emerald-500/5 to-transparent",
    barColor: "from-emerald-300 via-emerald-400 to-amber-300",
    label: "Opción D",
  },
};

export const INITIAL_PARTICIPANTS: Participant[] = [
  { id: "p-mateo", name: "Mateo R.", avatar: "🕶️", role: "invitado", isOnline: true },
  { id: "p-sofi", name: "Sofi L.", avatar: "👑", role: "invitado", isOnline: true },
  { id: "p-lucas", name: "Lucas M.", avatar: "🎤", role: "invitado", isOnline: true },
  { id: "p-valen", name: "Valen P.", avatar: "🥂", role: "invitado", isOnline: true },
  { id: "p-sebas", name: "Sebas V.", avatar: "⚡", role: "invitado", isOnline: true },
  { id: "p-camila", name: "Camila G.", avatar: "🔥", role: "invitado", isOnline: true },
];

export const INITIAL_CATEGORIES: AwardCategory[] = [
  {
    id: "cat-momento",
    number: 1,
    tag: "MOMENTO",
    title: "Momento Más Épico del Año",
    subtitle: "Ese instante que todavía sale en todas las conversaciones del grupo",
    emoji: "🎬",
    nominees: [
      {
        id: "nom-apagon",
        keyLabel: "A",
        shape: "triangle",
        title: "El apagón en la finca con karaoke a capela",
        protagonist: "La Crew Completa",
        context: "Sin luz por 3 horas y nadie soltó el micrófono improvisado.",
        votes: 5,
      },
      {
        id: "nom-uber",
        keyLabel: "B",
        shape: "diamond",
        title: "Uber pedido a otra ciudad por error",
        protagonist: "Mateo R.",
        context: "Miró la app a los 40 minutos y ya iba por autopista.",
        votes: 4,
      },
      {
        id: "nom-chilena",
        keyLabel: "C",
        shape: "circle",
        title: "Gol de chilena en chanclas a las 2 AM",
        protagonist: "Sebas V.",
        context: "Nadie sabe cómo no se rompió un tobillo, pero fue golazo.",
        votes: 2,
      },
      {
        id: "nom-pastel",
        keyLabel: "D",
        shape: "square",
        title: "Entrada triunfal con pastel directo al suelo",
        protagonist: "Camila G.",
        context: "Sobrevivió el centro y nos lo comimos con cuchara igual.",
        votes: 3,
      },
    ],
  },
  {
    id: "cat-chiste",
    number: 2,
    tag: "CHISTE",
    title: "Frase o Chiste Inmortal del Chat",
    subtitle: "Palabras legendarias que pasaron directo a stickers y memes",
    emoji: "😂",
    nominees: [
      {
        id: "nom-atajo",
        keyLabel: "A",
        shape: "triangle",
        title: "\"Tranquilos, yo conozco un atajo sin tráfico\"",
        protagonist: "Lucas M.",
        context: "Terminamos en una trocha sin señal durante dos horas.",
        votes: 4,
      },
      {
        id: "nom-cerveza",
        keyLabel: "B",
        shape: "diamond",
        title: "\"Solo vamos por una cerveza y nos devolvemos\"",
        protagonist: "Valen P.",
        context: "Desayunamos caldo a las 7:00 de la mañana.",
        votes: 6,
      },
      {
        id: "nom-audio",
        keyLabel: "C",
        shape: "circle",
        title: "\"No hace falta borrar ese audio\"",
        protagonist: "Santi D.",
        context: "Hoy es el tono de llamada oficial de medio grupo.",
        votes: 2,
      },
      {
        id: "nom-pica",
        keyLabel: "D",
        shape: "square",
        title: "\"Confía en mí, esa salsa no pica nada\"",
        protagonist: "Dani T.",
        context: "Se gastaron dos litros de leche intentando sobrevivir.",
        votes: 1,
      },
    ],
  },
  {
    id: "cat-evento",
    number: 3,
    tag: "EVENTO",
    title: "Mejor Evento o Salida Legendaria",
    subtitle: "La reunión que subió la vara para el próximo año",
    emoji: "🪩",
    nominees: [
      {
        id: "nom-viaje",
        keyLabel: "A",
        shape: "triangle",
        title: "El viaje improvisado sin reservación",
        protagonist: "Comité del Caos",
        context: "Planeado un viernes a medianoche, ejecutado a las 6 AM.",
        votes: 5,
      },
      {
        id: "nom-juicio",
        keyLabel: "B",
        shape: "diamond",
        title: "Noche de juegos que terminó en juicio oral",
        protagonist: "Casa de Sofi",
        context: "Alguien escondió cartas y casi rompe diez años de amistad.",
        votes: 4,
      },
      {
        id: "nom-asado",
        keyLabel: "C",
        shape: "circle",
        title: "Asado épico bajo tormenta eléctrica",
        protagonist: "Los Parrilleros",
        context: "Sosteniendo una carpa entre cuatro mientras salía la carne.",
        votes: 3,
      },
      {
        id: "nom-terraza",
        keyLabel: "D",
        shape: "square",
        title: "Año Nuevo en la terraza hasta el amanecer",
        protagonist: "Todos los OG",
        context: "Premiación falsa de las 4 AM que originó esta app.",
        votes: 2,
      },
    ],
  },
  {
    id: "cat-personaje",
    number: 4,
    tag: "PERSONAJE",
    title: "El Rey o Reina del After",
    subtitle: "Quien mantiene el ánimo arriba cuando todos ya piden taxi",
    emoji: "👑",
    nominees: [
      {
        id: "nom-sofi",
        keyLabel: "A",
        shape: "triangle",
        title: "Sofi \"Batería Infinita\"",
        protagonist: "Sofi L.",
        context: "0% sueño, 100% energía y siempre con otra ronda lista.",
        votes: 6,
      },
      {
        id: "nom-mateo",
        keyLabel: "B",
        shape: "diamond",
        title: "Mateo \"El Desaparecido\"",
        protagonist: "Mateo R.",
        context: "Se pierde 40 minutos y reaparece con empanadas para todos.",
        votes: 4,
      },
      {
        id: "nom-lucas",
        keyLabel: "C",
        shape: "circle",
        title: "Lucas \"DJ de Emergencia\"",
        protagonist: "Lucas M.",
        context: "No suelta el auxiliar ni aunque el parlante esté al 2%.",
        votes: 2,
      },
      {
        id: "nom-valen",
        keyLabel: "D",
        shape: "square",
        title: "Valen \"Evidencia en 4K\"",
        protagonist: "Valen P.",
        context: "Tiene guardado cada video comprometedor desde 2021.",
        votes: 2,
      },
    ],
  },
];

export const PHASE_LABELS: Record<GalaPhase, string> = {
  lobby: "Sala de Espera",
  tributo: "En Memoria",
  presentando: "Presentando Nominados",
  votando: "Votación en Vivo",
  revelado: "Ganador de Categoría",
  recuento: "Recuento Final",
};
