import { useSyncExternalStore } from "react";

// Un código pedido por correo que falta escribir (decisión 168). Se guarda en el navegador porque
// para leer el correo hay que salir de Spotter, y el teléfono puede cerrar la app mientras tanto: al
// volver, la pantalla del código sigue ahí. Se guarda el correo, nunca el código.
export type ParaQue = "registro" | "recuperar" | "cambiar-correo";
export type CodigoPendiente = { email: string; enviado: number };

const DURACION_MS = 60 * 60 * 1000; // después de una hora se empieza de nuevo
const clave = (paraQue: ParaQue) => `spotter:codigo:${paraQue}`;
const oyentes = new Set<() => void>();
// Si el navegador no deja guardar, vive en memoria hasta recargar.
const memoria = new Map<string, string>();

function leer(paraQue: ParaQue): string {
  try {
    return localStorage.getItem(clave(paraQue)) ?? memoria.get(clave(paraQue)) ?? "";
  } catch {
    return memoria.get(clave(paraQue)) ?? "";
  }
}

function escribir(paraQue: ParaQue, valor: string) {
  if (valor) memoria.set(clave(paraQue), valor);
  else memoria.delete(clave(paraQue));
  try {
    if (valor) localStorage.setItem(clave(paraQue), valor);
    else localStorage.removeItem(clave(paraQue));
  } catch {
    // Sin almacenamiento: queda en memoria.
  }
  oyentes.forEach((avisar) => avisar());
}

export function guardarPendiente(paraQue: ParaQue, email: string) {
  escribir(paraQue, JSON.stringify({ email: email.trim().toLowerCase(), enviado: Date.now() }));
}

export function borrarPendiente(paraQue: ParaQue) {
  escribir(paraQue, "");
}

// Lo guardado, o null si no hay nada, está roto o ya es viejo.
export function interpretar(texto: string, ahora: number): CodigoPendiente | null {
  try {
    const p = JSON.parse(texto);
    if (typeof p?.email !== "string" || typeof p?.enviado !== "number") return null;
    const edad = ahora - p.enviado;
    return edad >= 0 && edad < DURACION_MS ? { email: p.email, enviado: p.enviado } : null;
  } catch {
    return null;
  }
}

function suscribir(avisar: () => void) {
  oyentes.add(avisar);
  return () => oyentes.delete(avisar);
}

export function usePendiente(paraQue: ParaQue): CodigoPendiente | null {
  const texto = useSyncExternalStore(
    suscribir,
    () => {
      const guardado = leer(paraQue);
      return interpretar(guardado, Date.now()) ? guardado : "";
    },
    () => "",
  );
  // Ya se comprobó arriba que no es viejo.
  return texto ? (JSON.parse(texto) as CodigoPendiente) : null;
}
