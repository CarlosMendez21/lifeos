// Señal de vida que envía la ventana de LifeOS a la API (solo en la app de escritorio).
// Si la ventana se cierra, la API deja de recibir señales y se apaga sola.

let lastSeen: number | null = null;

export function touchPresence(now: number = Date.now()): void {
  lastSeen = now;
}

/** Milisegundos desde la última señal, o null si todavía no llegó ninguna. */
export function presenceIdleFor(now: number = Date.now()): number | null {
  return lastSeen === null ? null : now - lastSeen;
}

export function resetPresence(): void {
  lastSeen = null;
}
