"use client";

const GRADIENTS = [
  "from-amber-300 to-orange-500",
  "from-rose-400 to-fuchsia-600",
  "from-sky-400 to-indigo-600",
  "from-emerald-300 to-teal-600",
  "from-violet-400 to-purple-700",
  "from-lime-300 to-green-600",
];

function hash(text: string) {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

export function PlayerAvatar({
  name,
  src,
  className = "h-20 w-20 text-2xl",
}: {
  name: string;
  src: string | null;
  className?: string;
}) {
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={name}
        draggable={false}
        className={`${className} rounded-full object-cover`}
      />
    );
  }
  return (
    <div
      aria-label={name}
      className={`${className} flex items-center justify-center rounded-full bg-linear-to-br font-bold text-black/80 ${
        GRADIENTS[hash(name) % GRADIENTS.length]
      }`}
    >
      {initials(name)}
    </div>
  );
}
