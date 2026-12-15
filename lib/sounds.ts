"use client";

/**
 * Efectos de sonido sintetizados con Web Audio API (sin archivos externos).
 * Los navegadores exigen una interacción del usuario antes de reproducir
 * audio, por eso la pantalla TV tiene un botón para activar el sonido.
 */

let ctx: AudioContext | null = null;

export async function unlockAudio() {
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === "suspended") await ctx.resume();
}

function tone(
  freq: number,
  start: number,
  duration: number,
  type: OscillatorType,
  volume: number,
) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.05);
}

/** Campanita ascendente y brillante: alguien entró. */
export function playJoin() {
  if (!ctx || ctx.state !== "running") return;
  const t = ctx.currentTime;
  [659.25, 987.77, 1318.51].forEach((f, i) => {
    tone(f, t + i * 0.08, 0.5, "triangle", 0.18);
    tone(f * 2, t + i * 0.08, 0.25, "sine", 0.04);
  });
}

/** Tono descendente suave: alguien salió. */
export function playLeave() {
  if (!ctx || ctx.state !== "running") return;
  const t = ctx.currentTime;
  [523.25, 392].forEach((f, i) => {
    tone(f, t + i * 0.08, 0.5, "triangle", 0.18);
    tone(f * 2, t + i * 0.08, 0.25, "sine", 0.04);
  });
}
