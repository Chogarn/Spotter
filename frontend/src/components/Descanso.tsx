"use client";

import { SkipForward, Timer } from "lucide-react";
import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "cn";

// Reloj de descanso (#59, decisiones 48 y 155). Arranca solo con "Serie hecha" (también después de
// la última serie, antes del ejercicio siguiente) y se puede arrancar a mano con el botón chico;
// dura lo que propuso la IA para el ejercicio (`rest_seconds`). El tiempo se calcula con la hora de fin y no contando segundos: con
// la pantalla apagada el navegador pausa los temporizadores y así no se atrasa.
// Vive en un contexto del layout de las pantallas con sesión para que siga corriendo al cambiar
// de pantalla (es el primer estado compartido entre pantallas; ver #17).

type Corriendo = {
  fin: number; // hora (ms) en que termina
  total: number; // duración en ms, con los ajustes de ±15 s (para el círculo)
  clave: string; // qué ejercicio lo arrancó: "semana-día-ejercicio"
  href: string; // adónde vuelve la franja
  nombre: string; // el ejercicio, para la franja
};

type Descanso = {
  corriendo: Corriendo | null;
  restanteMs: number;
  // La clave del ejercicio cuyo descanso acaba de terminar ("Listo, siguiente serie").
  terminado: string | null;
  iniciar: (datos: { segundos: number; clave: string; href: string; nombre: string }) => void;
  ajustar: (segundos: number) => void;
  saltar: () => void;
  olvidarAviso: () => void;
  // El ejercicio que muestra el círculo avisa que está a la vista, para no repetirlo en la franja.
  setMostrando: (mostrando: boolean) => void;
  // La mini barra de "entrenando ahora" avisa que está a la vista: ella muestra la cuenta atrás,
  // así que la franja del descanso no se repite.
  setMiniBarra: (visible: boolean) => void;
};

const Contexto = createContext<Descanso | null>(null);
const GUARDADO = "spotter_descanso";

export function useDescanso(): Descanso {
  const valor = useContext(Contexto);
  if (!valor) throw new Error("useDescanso va dentro de <DescansoProvider>");
  return valor;
}

// Lo guardado sobrevive a recargar la página; si el navegador no deja leerlo, se arranca vacío.
function leerGuardado(): Corriendo | null {
  try {
    const texto = sessionStorage.getItem(GUARDADO);
    const leido = texto ? (JSON.parse(texto) as Corriendo) : null;
    return leido && leido.fin > Date.now() ? leido : null;
  } catch {
    return null;
  }
}

function guardar(valor: Corriendo | null) {
  try {
    if (valor) sessionStorage.setItem(GUARDADO, JSON.stringify(valor));
    else sessionStorage.removeItem(GUARDADO);
  } catch {
    // Sin almacenamiento el reloj igual funciona mientras no se recargue la página.
  }
}

export function DescansoProvider({ children }: { children: React.ReactNode }) {
  const [corriendo, setCorriendo] = useState<Corriendo | null>(null);
  // La hora se lee recién en el navegador (no al prerenderizar): solo importa mientras corre.
  const [ahora, setAhora] = useState(0);
  const [terminado, setTerminado] = useState<string | null>(null);
  const [mostrando, setMostrandoEstado] = useState(false);
  const [miniBarra, setMiniBarraEstado] = useState(false);

  // Recupera un descanso que seguía corriendo antes de recargar. Va en un callback (y no en el
  // render) porque el almacenamiento solo existe en el navegador, no al prerenderizar.
  useEffect(() => {
    const espera = window.setTimeout(() => {
      const guardado = leerGuardado();
      if (guardado) setCorriendo(guardado);
    }, 0);
    return () => window.clearTimeout(espera);
  }, []);

  // Mientras corre, se actualiza cuatro veces por segundo (una si se pidió reducir el movimiento).
  // Al llegar a cero: vibra (si el dispositivo lo permite), avisa y se apaga.
  useEffect(() => {
    if (!corriendo) return;
    const reducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tick = () => {
      const t = Date.now();
      setAhora(t);
      if (t < corriendo.fin) return;
      try {
        navigator.vibrate?.([300, 150, 300]);
      } catch {
        // Algunos navegadores no vibran; el aviso en pantalla alcanza.
      }
      setTerminado(corriendo.clave);
      setCorriendo(null);
      guardar(null);
    };
    tick();
    const intervalo = window.setInterval(tick, reducido ? 1000 : 250);
    // Al volver a mostrar la pantalla (se había apagado), se recalcula enseguida.
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(intervalo);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [corriendo]);

  const iniciar = useCallback<Descanso["iniciar"]>(({ segundos, clave, href, nombre }) => {
    const valor = { fin: Date.now() + segundos * 1000, total: segundos * 1000, clave, href, nombre };
    setTerminado(null);
    setAhora(Date.now());
    setCorriendo(valor);
    guardar(valor);
  }, []);

  const ajustar = useCallback((segundos: number) => {
    setCorriendo((actual) => {
      if (!actual) return actual;
      const valor = {
        ...actual,
        fin: actual.fin + segundos * 1000,
        total: Math.max(actual.total + segundos * 1000, 1000),
      };
      guardar(valor);
      return valor;
    });
    setAhora(Date.now());
  }, []);

  const saltar = useCallback(() => {
    setCorriendo(null);
    guardar(null);
  }, []);

  const olvidarAviso = useCallback(() => setTerminado(null), []);
  const setMostrando = useCallback((valor: boolean) => setMostrandoEstado(valor), []);
  const setMiniBarra = useCallback((valor: boolean) => setMiniBarraEstado(valor), []);

  const restanteMs = corriendo ? Math.max(corriendo.fin - ahora, 0) : 0;

  return (
    <Contexto.Provider
      value={{ corriendo, restanteMs, terminado, iniciar, ajustar, saltar, olvidarAviso, setMostrando, setMiniBarra }}
    >
      {children}
      {corriendo && !mostrando && !miniBarra && <FranjaDescanso corriendo={corriendo} restanteMs={restanteMs} />}
    </Contexto.Provider>
  );
}

// "1:24"
export function reloj(ms: number): string {
  const segundos = Math.ceil(ms / 1000);
  return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, "0")}`;
}

// Para lectores de pantalla: "1 minuto 24 segundos".
export function relojEnPalabras(ms: number): string {
  const segundos = Math.ceil(ms / 1000);
  const m = Math.floor(segundos / 60);
  const s = segundos % 60;
  const partes = [];
  if (m) partes.push(`${m} ${m === 1 ? "minuto" : "minutos"}`);
  if (s || !m) partes.push(`${s} ${s === 1 ? "segundo" : "segundos"}`);
  return partes.join(" ");
}

// La franja arriba de la barra de navegación cuando el reloj corre y no está a la vista.
function FranjaDescanso({ corriendo, restanteMs }: { corriendo: Corriendo; restanteMs: number }) {
  return (
    <Link
      href={corriendo.href}
      className="fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-xl items-center gap-3 rounded-full bg-primary px-4 py-2.5 text-primary-foreground no-underline shadow-md max-sm:mx-3"
      aria-label={`Descanso de ${corriendo.nombre}: quedan ${relojEnPalabras(restanteMs)}. Volver al ejercicio`}
    >
      <Timer className="size-5 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate text-sm">Descanso · {corriendo.nombre}</span>
      <span className="font-heading text-2xl leading-none font-bold tabular-nums">{reloj(restanteMs)}</span>
    </Link>
  );
}

// El disco de pesa del descanso (decisión 155): un disco en tinta con agujero, y la parte que queda
// del descanso en rojo, que se vacía. Terminado, el disco entero se pone verde.
function DiscoDescanso({ fraccion, listo = false, children }: { fraccion: number; listo?: boolean; children: React.ReactNode }) {
  const radio = 76;
  const largo = 2 * Math.PI * radio;
  return (
    <div className="relative my-3 size-56">
      <svg viewBox="0 0 190 190" className="size-full" aria-hidden="true">
        <circle cx="95" cy="95" r="90" className={listo ? "fill-disco-verde" : "fill-disco-tinta"} />
        {!listo && (
          <g className="origin-center -rotate-90">
            <circle cx="95" cy="95" r={radio} fill="none" stroke="#2c3750" strokeWidth="16" />
            <circle
              cx="95"
              cy="95"
              r={radio}
              fill="none"
              className="stroke-disco-rojo"
              strokeWidth="16"
              strokeDasharray={largo}
              strokeDashoffset={largo * (1 - fraccion)}
            />
          </g>
        )}
        <circle cx="95" cy="95" r="60" className="fill-background" />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}

// Lo que viene después del descanso ("Serie 2 · 10 reps · 80 kg"), en una tarjeta.
function Sigue({ texto }: { texto: string }) {
  return (
    <p className="mt-4 mb-0 w-full rounded-xl bg-card px-4 py-3 text-sm">
      <span className="text-muted-foreground">Sigue:</span> <span className="font-heading text-lg font-bold">{texto}</span>
    </p>
  );
}

// El disco que ocupa el lugar de la serie mientras corre el descanso de este ejercicio.
export function RelojCircular({ sigue }: { sigue: string }) {
  const { corriendo, restanteMs, ajustar, saltar, setMostrando } = useDescanso();
  useEffect(() => {
    setMostrando(true);
    return () => setMostrando(false);
  }, [setMostrando]);
  if (!corriendo) return null;

  const fraccion = Math.min(restanteMs / corriendo.total, 1);

  return (
    <section className="mt-3 flex flex-col items-center">
      <div role="timer" aria-label={`Descanso: quedan ${relojEnPalabras(restanteMs)}`}>
        <DiscoDescanso fraccion={fraccion}>
          <span className="text-sm text-muted-foreground" aria-hidden="true">Descanso</span>
          <span className="font-heading text-5xl leading-none font-bold tabular-nums" aria-hidden="true">
            {reloj(restanteMs)}
          </span>
          <span className="text-sm text-muted-foreground" aria-hidden="true">de {reloj(corriendo.total)}</span>
        </DiscoDescanso>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="lg" type="button" onClick={() => ajustar(-10)} aria-label="Restar 10 segundos">
          −10 s
        </Button>
        <Button variant="outline" size="lg" type="button" onClick={() => ajustar(10)} aria-label="Sumar 10 segundos">
          +10 s
        </Button>
      </div>
      <Sigue texto={sigue} />
      <Button size="xl" className="mt-4 w-full" type="button" onClick={saltar}>
        Saltar descanso <SkipForward />
      </Button>
    </section>
  );
}

// Al terminar el descanso: el disco verde con "¡Listo!" y un botón que muestra lo que sigue.
export function ListoDescanso({ sigue, onSeguir }: { sigue: string; onSeguir: () => void }) {
  return (
    <section className="mt-3 flex flex-col items-center">
      <p role="status" className="sr-only">
        Descanso terminado. Sigue: {sigue}
      </p>
      <DiscoDescanso fraccion={0} listo>
        <span className="font-heading text-4xl leading-none font-bold text-disco-verde-texto">¡Listo!</span>
      </DiscoDescanso>
      <Button size="xl" className="mt-1 w-full" type="button" onClick={onSeguir}>
        {sigue}
      </Button>
    </section>
  );
}

// El descanso del ejercicio, a la vista antes de empezar (decisión 155).
export function EtiquetaDescanso({ segundos, className }: { segundos: number; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full bg-card px-2.5 py-1 text-sm font-medium tabular-nums",
        className,
      )}
      aria-label={`Descanso entre series: ${relojEnPalabras(segundos * 1000)}`}
    >
      <Timer className="size-4" aria-hidden="true" />
      {reloj(segundos * 1000)}
    </span>
  );
}

// El botón chico que arranca el descanso a mano (si se saltó por error), al lado de "Serie hecha".
export function BotonDescanso({
  segundos,
  clave,
  href,
  nombre,
  className,
}: {
  segundos: number;
  clave: string;
  href: string;
  nombre: string;
  className?: string;
}) {
  const { iniciar } = useDescanso();
  return (
    <Button
      variant="ghost"
      type="button"
      className={cn("size-12 text-muted-foreground", className)}
      onClick={() => iniciar({ segundos, clave, href, nombre })}
      aria-label={`Iniciar descanso de ${reloj(segundos * 1000)}`}
    >
      <Timer className="size-5" />
    </Button>
  );
}
