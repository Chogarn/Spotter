"use client";

import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { EditarSeries } from "@/components/armar/EditarSeries";
import { ElegirEjercicio } from "@/components/armar/ElegirEjercicio";
import { Cargando } from "@/components/Cargando";
import { Confirmar } from "@/components/Confirmar";
import { ErrorMessage } from "@/components/ErrorMessage";
import { Resumen } from "@/components/ExerciseRow";
import { Flecha } from "@/components/Flecha";
import { Franja } from "@/components/Franja";
import { InfoEjercicio } from "@/components/InfoEjercicio";
import { Button } from "@/components/ui/button";
import { apiFetch, readError, type Proposal } from "@/lib/api";
import {
  borrarBorrador,
  type Continuacion,
  desdePropuesta,
  desdeSemana,
  type EjercicioCatalogo,
  guardarBorrador,
  type ItemArmado,
  leerBorrador,
  MAX_EJERCICIOS_POR_DIA,
  MUSCULO,
  pedirUsuario,
  type RutinaArmada,
  type SemanaSiguiente,
  textoHecho,
} from "@/lib/armar";
import { goalText, restText } from "@/lib/format";
import { cn } from "cn";

function continuacion(semana: SemanaSiguiente | null): Continuacion | null {
  return semana && { rutina: semana.routine_id, semana: semana.week_number };
}

function resumen(ejercicio: EjercicioCatalogo, item: ItemArmado): string {
  const unidad = { strength: "", isometric: " s", cardio: " min" }[ejercicio.kind];
  const base = item.sets === 1 && ejercicio.kind === "cardio" ? "" : `${item.sets} × `;
  const kilos = item.weight === null ? "" : ` · ${item.weight.toLocaleString("es-AR")} kg`;
  return `${base}${item.amount}${unidad}${kilos}`;
}

async function pedirCatalogo(nivel: string): Promise<EjercicioCatalogo[]> {
  const res = await apiFetch(`/exercises/catalog?level=${encodeURIComponent(nivel)}`);
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

// La semana anterior de una rutina propia, para ajustarla (decisión 162).
async function pedirSemana(rutina: number): Promise<SemanaSiguiente> {
  const res = await apiFetch(`/routines/${rutina}/next-week`);
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

// La propuesta propia sin aceptar: la de esa rutina, o la de una rutina nueva si no se continúa ninguna.
async function propuestaPropiaPendiente(rutina: number | null): Promise<Proposal | null> {
  const res = await apiFetch(`/proposals/pending`);
  if (!res.ok) return null;
  const propuesta: Proposal = await res.json();
  return propuesta.manual && (propuesta.routine_id ?? null) === rutina ? propuesta : null;
}

// "Armarla yo" (decisión 160): la persona elige los ejercicios de cada día. Retoma el borrador de
// este aparato o, si ya la mandó a revisar, la propuesta pendiente. Nada toca el plan hasta aceptarla.
export default function ArmarPage() {
  const router = useRouter();
  const [usuario, setUsuario] = useState<number | null>(null);
  const [rutina, setRutina] = useState<RutinaArmada | null>(null);
  const [catalogo, setCatalogo] = useState<EjercicioCatalogo[]>([]);
  // Solo en la semana siguiente de una rutina propia: la anterior, con lo que hizo.
  const [anterior, setAnterior] = useState<SemanaSiguiente | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [diaActual, setDiaActual] = useState(0);
  const [eligiendo, setEligiendo] = useState(false);
  // El ejercicio cuyas series se están cargando; `posicion` vacía si todavía no está en el día.
  const [editando, setEditando] = useState<{ ejercicio: EjercicioCatalogo; posicion: number | null } | null>(null);
  const [descartando, setDescartando] = useState(false);
  const [enviando, setEnviando] = useState(false);

  // Se vuelve a leer cada vez que se muestra la pantalla: Next la conserva oculta al navegar.
  useEffect(() => {
    let vigente = true;
    async function cargar() {
      const id = await pedirUsuario();
      const rutinaId = Number(new URLSearchParams(window.location.search).get("continuar")) || null;
      const semana = rutinaId === null ? null : await pedirSemana(rutinaId);
      let armada = leerBorrador(id, continuacion(semana));
      const pendiente = armada ? null : await propuestaPropiaPendiente(rutinaId);
      if (!armada && !pendiente && semana) armada = desdeSemana(semana);
      const nivel = armada?.level ?? pendiente?.level;
      const ejercicios = nivel ? await pedirCatalogo(nivel) : [];
      if (pendiente) armada = desdePropuesta(pendiente, ejercicios);
      if (!vigente) return;
      // Un ejercicio que ya no está en el catálogo no se puede guardar: se saca del borrador.
      const ids = new Set(ejercicios.map((e) => e.id));
      setUsuario(id);
      setAnterior(semana);
      setCatalogo(ejercicios);
      setRutina(armada && { ...armada, dias: armada.dias.map((d) => d.filter((e) => ids.has(e.id))) });
      setDiaActual((d) => Math.min(d, (armada?.dias.length ?? 1) - 1));
      setError("");
    }
    cargar()
      .catch((e) => vigente && setError(e.message))
      .finally(() => vigente && setCargando(false));
    return () => {
      vigente = false;
    };
  }, []);

  if (cargando) return <Cargando />;

  if (!rutina || usuario === null) {
    return (
      <main className="mx-auto w-full max-w-xl px-4 pt-6">
        {error ? <ErrorMessage>{error}</ErrorMessage> : <p>No tenés una rutina a medio armar.</p>}
        <Button variant="outline" nativeButton={false} render={<Link href="/" />}>
          Ir a Inicio
        </Button>
      </main>
    );
  }

  const { dias } = rutina;
  const continua = continuacion(anterior);
  const hechoAntes = new Map(anterior?.days[diaActual]?.map((e) => [e.catalog_id, e.done]));
  const dia = dias[diaActual];
  const porId = new Map(catalogo.map((c) => [c.id, c]));
  const musculos = [...new Set(dia.map((e) => MUSCULO[porId.get(e.id)?.primary_muscle ?? ""]).filter(Boolean))];
  const series = dia.reduce((total, e) => total + e.sets, 0);
  const ocupado = enviando;

  function cambiarDia(nuevo: ItemArmado[]) {
    if (!rutina || usuario === null) return;
    const armada = { ...rutina, dias: dias.map((d, i) => (i === diaActual ? nuevo : d)) };
    setRutina(armada);
    guardarBorrador(usuario, armada, continua);
    setError("");
  }

  function mover(desde: number, hacia: number) {
    const nuevo = [...dia];
    [nuevo[desde], nuevo[hacia]] = [nuevo[hacia], nuevo[desde]];
    cambiarDia(nuevo);
  }

  function irADia(i: number) {
    setDiaActual(i);
    setError("");
  }

  async function revisar() {
    if (!rutina || usuario === null) return;
    const vacio = dias.findIndex((d) => d.length === 0);
    if (vacio >= 0) {
      setDiaActual(vacio);
      setError(`Al Día ${vacio + 1} le falta al menos un ejercicio.`);
      return;
    }
    setError("");
    setEnviando(true);
    try {
      const res = await apiFetch(`/proposals/manual`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goal: rutina.goal,
          level: rutina.level,
          ...(continua ? { routine_id: continua.rutina } : {}),
          days: dias.map((d) => ({
            exercises: d.map((e) => ({
              catalog_id: e.id,
              sets: e.sets,
              amount: e.amount,
              weight_kg: e.weight,
              rest_seconds: e.rest,
            })),
          })),
        }),
      });
      if (res.ok) {
        const propuesta: Proposal = await res.json();
        // Desde acá la guarda el servidor: "Seguir editando" la trae de la propuesta.
        borrarBorrador(usuario, continua);
        // Navegación completa, como al generar con la IA (en producción el router a veces no la abría).
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a propósito, ver arriba
        window.location.assign(`/rutina/propuesta/${propuesta.id}`);
        return; // el botón queda bloqueado hasta que cambia la página
      } else {
        setError(await readError(res));
      }
    } catch {
      setError("No se pudo conectar con el servidor");
    }
    setEnviando(false);
  }

  async function descartar() {
    if (usuario === null) return;
    setDescartando(false);
    try {
      const pendiente = await propuestaPropiaPendiente(continua?.rutina ?? null);
      if (pendiente) {
        const res = await apiFetch(`/proposals/${pendiente.id}/discard`, { method: "POST" });
        if (!res.ok) throw new Error(await readError(res));
      }
      borrarBorrador(usuario, continua);
      router.push("/");
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo conectar con el servidor");
    }
  }

  return (
    <main className="flex flex-1 flex-col">
      <Franja
        aros="amarillo"
        volver={{ href: "/" }}
        titulo={anterior ? `Armá la semana ${anterior.week_number}` : "Armá tu rutina"}
        subtitulo={`${goalText[rutina.goal] ?? rutina.goal} · ${rutina.level} · ${dias.length} días`}
        compacta
      />
      <div className="mx-auto w-full max-w-xl px-4 pt-5 pb-10">
        <div className="flex items-center gap-1">
          <Flecha direccion="anterior" que="Día" visible={diaActual > 0} onClick={() => irADia(diaActual - 1)} />
          {dias.map((d, i) => (
            <button
              key={i}
              type="button"
              onClick={() => irADia(i)}
              aria-label={`Día ${i + 1}${d.length ? "" : ", sin ejercicios"}`}
              aria-current={i === diaActual ? "step" : undefined}
              className="group flex-1 py-3 outline-none"
            >
              <span
                className={cn(
                  "block h-2 rounded-full group-focus-visible:ring-3 group-focus-visible:ring-ring/50",
                  i === diaActual ? "bg-disco-tinta" : d.length ? "bg-disco-verde" : "bg-border",
                )}
              />
            </button>
          ))}
          <Flecha
            direccion="siguiente"
            que="Día"
            visible={diaActual < dias.length - 1}
            onClick={() => irADia(diaActual + 1)}
          />
        </div>

        <h2 className="mt-2 mb-0 text-4xl">Día {diaActual + 1}</h2>
        <p className="mt-0 mb-4 text-muted-foreground" aria-live="polite">
          {dia.length ? `${musculos.join(", ")} · ${series} series` : "Todavía no tiene ejercicios"}
        </p>

        <ol className="m-0 grid list-none gap-2.5 p-0">
          {dia.map((item, i) => {
            const ejercicio = porId.get(item.id);
            if (!ejercicio) return null;
            return (
              <li key={item.id} className="rounded-2xl bg-card px-4 pt-3 pb-1.5">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <span className="block font-heading text-[1.35rem] leading-tight font-bold">{ejercicio.name}</span>
                    <Resumen
                      texto={resumen(ejercicio, item)}
                      className="font-heading text-lg leading-tight font-semibold"
                    />
                    {ejercicio.kind !== "cardio" && (
                      <span className="block text-sm text-muted-foreground">descanso {restText(item.rest)}</span>
                    )}
                    {hechoAntes.has(item.id) && (
                      <span className="block text-sm text-muted-foreground">
                        Semana pasada: {textoHecho(hechoAntes.get(item.id) ?? [])}
                      </span>
                    )}
                  </div>
                  <InfoEjercicio nombre={ejercicio.name} comoHacerlo={ejercicio.how_to} porQue={null} />
                </div>
                <div className="-mx-2 mt-1 flex">
                  <Accion Icono={ArrowUp} texto={`Subir ${ejercicio.name}`} disabled={i === 0} onClick={() => mover(i, i - 1)} />
                  <Accion
                    Icono={ArrowDown}
                    texto={`Bajar ${ejercicio.name}`}
                    disabled={i === dia.length - 1}
                    onClick={() => mover(i, i + 1)}
                  />
                  <span className="flex-1" />
                  <Accion
                    Icono={Pencil}
                    texto={`Editar ${ejercicio.name}`}
                    onClick={() => setEditando({ ejercicio, posicion: i })}
                  />
                  <Accion
                    Icono={Trash2}
                    texto={`Quitar ${ejercicio.name}`}
                    onClick={() => cambiarDia(dia.filter((_, j) => j !== i))}
                  />
                </div>
              </li>
            );
          })}
        </ol>

        {dia.length < MAX_EJERCICIOS_POR_DIA ? (
          <Button variant="outline" size="xl" type="button" className="mt-3 w-full" onClick={() => setEligiendo(true)}>
            <Plus aria-hidden="true" />
            Agregar ejercicio
          </Button>
        ) : (
          <p className="text-center text-sm text-muted-foreground">
            Llegaste al máximo de {MAX_EJERCICIOS_POR_DIA} ejercicios por día.
          </p>
        )}
        <button
          type="button"
          onClick={() => setDescartando(true)}
          className="mx-auto mt-4 block rounded-full px-4 py-2 text-sm font-medium text-destructive outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {anterior ? "Descartar semana" : "Descartar rutina"}
        </button>
        {error && <ErrorMessage>{error}</ErrorMessage>}
      </div>

      {/* Fijo abajo, apoyado sobre la barra de navegación, como Aceptar y Descartar en la propuesta. */}
      <div className="fixed inset-x-0 bottom-[calc(var(--alto-barra)+1px+env(safe-area-inset-bottom))] z-30 border-t border-border bg-card">
        <div className="mx-auto max-w-xl px-4 pt-3 pb-8">
          <Button size="xl" type="button" className="w-full" onClick={revisar} disabled={ocupado}>
            {ocupado ? "Guardando…" : anterior ? "Revisar semana" : "Revisar rutina"}
          </Button>
        </div>
      </div>

      {eligiendo && !editando && (
        <ElegirEjercicio
          catalogo={catalogo}
          usados={new Set(dia.map((e) => e.id))}
          onElegir={(ejercicio) => setEditando({ ejercicio, posicion: null })}
          onCerrar={() => setEligiendo(false)}
        />
      )}
      {editando && (
        <EditarSeries
          ejercicio={editando.ejercicio}
          objetivo={rutina.goal}
          item={editando.posicion === null ? null : dia[editando.posicion]}
          accion={editando.posicion === null ? `Agregar al Día ${diaActual + 1}` : "Guardar"}
          onCerrar={() => setEditando(null)}
          onGuardar={(item) => {
            const { posicion } = editando;
            cambiarDia(posicion === null ? [...dia, item] : dia.map((e, i) => (i === posicion ? item : e)));
            setEditando(null);
            setEligiendo(false);
          }}
        />
      )}
      <Confirmar
        abierto={descartando}
        titulo={anterior ? "¿Descartar esta semana?" : "¿Descartar esta rutina?"}
        texto={
          anterior
            ? "Se borra lo que cambiaste. Tu rutina y las semanas anteriores quedan igual."
            : "Se borra todo lo que armaste. No cambia tus otras rutinas ni tu progreso."
        }
        accion="Descartar"
        onConfirmar={descartar}
        onCancelar={() => setDescartando(false)}
      />
    </main>
  );
}

function Accion({
  Icono,
  texto,
  disabled = false,
  onClick,
}: {
  Icono: typeof Pencil;
  texto: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={texto}
      disabled={disabled}
      onClick={onClick}
      className="flex size-11 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-25"
    >
      <Icono className="size-5" aria-hidden="true" />
    </button>
  );
}
