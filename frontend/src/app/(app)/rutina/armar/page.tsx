"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { EditarSeries } from "@/components/armar/EditarSeries";
import { ElegirEjercicio } from "@/components/armar/ElegirEjercicio";
import { Cargando } from "@/components/Cargando";
import { Confirmar } from "@/components/Confirmar";
import { ErrorMessage } from "@/components/ErrorMessage";
import { Franja } from "@/components/Franja";
import { Button } from "@/components/ui/button";
import { apiFetch, readError, type Proposal } from "@/lib/api";
import {
  agregarDia,
  borrarBorrador,
  type Continuacion,
  desdePropuesta,
  desdeSemana,
  type EjercicioCatalogo,
  EN_BLANCO,
  guardarBorrador,
  type ItemArmado,
  leerBorrador,
  MAX_DIAS,
  MAX_EJERCICIOS_POR_DIA,
  pedirUsuario,
  quitarDia,
  type RutinaArmada,
  type SemanaSiguiente,
  textoHecho,
} from "@/lib/armar";

function continuacion(semana: SemanaSiguiente | null): Continuacion | null {
  return semana && { rutina: semana.routine_id, semana: semana.week_number };
}

const UNIDAD = { strength: "", isometric: " s", cardio: " min" };

async function pedirCatalogo(): Promise<EjercicioCatalogo[]> {
  const res = await apiFetch(`/exercises/catalog`);
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

// La semana anterior de una rutina propia, para ajustarla (decisión 162).
async function pedirSemana(rutina: number): Promise<SemanaSiguiente> {
  const res = await apiFetch(`/routines/${rutina}/next-week`);
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

// Una rutina propia que quedó a revisar antes de la decisión 164 (hoy se guarda directo): la de esa
// rutina, o la de una nueva si no se continúa ninguna.
async function propuestaPropiaPendiente(rutina: number | null): Promise<Proposal | null> {
  const res = await apiFetch(`/proposals/pending`);
  if (!res.ok) return null;
  const propuesta: Proposal = await res.json();
  return propuesta.manual && (propuesta.routine_id ?? null) === rutina ? propuesta : null;
}

// La rutina manual (decisión 164): una planilla en blanco donde la persona suma días (hasta 7) y
// ejercicios, sin objetivo, nivel ni avisos. Retoma el borrador de este aparato. "Guardar" la deja
// lista para entrenar. Con `?continuar=ID` arranca de la semana anterior copiada (decisión 162).
export default function ArmarPage() {
  const [usuario, setUsuario] = useState<number | null>(null);
  const [rutina, setRutina] = useState<RutinaArmada | null>(null);
  const [catalogo, setCatalogo] = useState<EjercicioCatalogo[]>([]);
  // Solo en la semana siguiente de una rutina propia: la anterior, con lo que hizo.
  const [anterior, setAnterior] = useState<SemanaSiguiente | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [eligiendo, setEligiendo] = useState<number | null>(null); // el día al que se le suma un ejercicio
  // El ejercicio cuyas series se están cargando; `posicion` vacía si todavía no está en el día.
  const [editando, setEditando] = useState<{ ejercicio: EjercicioCatalogo; dia: number; posicion: number | null } | null>(null);
  const [quitando, setQuitando] = useState<number | null>(null); // el día que se está por quitar
  const [descartando, setDescartando] = useState(false);
  const [guardando, setGuardando] = useState(false);

  // Se vuelve a leer cada vez que se muestra la pantalla: Next la conserva oculta al navegar.
  useEffect(() => {
    let vigente = true;
    async function cargar() {
      const id = await pedirUsuario();
      const rutinaId = Number(new URLSearchParams(window.location.search).get("continuar")) || null;
      const [semana, ejercicios] = await Promise.all([rutinaId === null ? null : pedirSemana(rutinaId), pedirCatalogo()]);
      let armada = leerBorrador(id, continuacion(semana));
      if (!armada) {
        const pendiente = await propuestaPropiaPendiente(rutinaId);
        armada = pendiente ? desdePropuesta(pendiente, ejercicios) : semana ? desdeSemana(semana) : EN_BLANCO;
      }
      if (!vigente) return;
      // Un ejercicio que ya no está en el catálogo no se puede guardar: se saca del borrador.
      const ids = new Set(ejercicios.map((e) => e.id));
      setUsuario(id);
      setAnterior(semana);
      setCatalogo(ejercicios);
      setRutina({ ...armada, dias: armada.dias.map((d) => d.filter((e) => ids.has(e.id))) });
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
        <ErrorMessage>{error}</ErrorMessage>
        <Button variant="outline" nativeButton={false} render={<Link href="/" />}>
          Ir a Inicio
        </Button>
      </main>
    );
  }

  const { dias, origen } = rutina;
  const continua = continuacion(anterior);
  const porId = new Map(catalogo.map((c) => [c.id, c]));
  const total = dias.reduce((suma, d) => suma + d.length, 0);

  function cambiar(armada: RutinaArmada) {
    if (usuario === null) return;
    setRutina(armada);
    guardarBorrador(usuario, armada, continua);
    setError("");
  }

  function cambiarDia(dia: number, nuevo: ItemArmado[]) {
    cambiar({ origen, dias: dias.map((d, i) => (i === dia ? nuevo : d)) });
  }

  function mover(dia: number, desde: number, hacia: number) {
    const nuevo = [...dias[dia]];
    [nuevo[desde], nuevo[hacia]] = [nuevo[hacia], nuevo[desde]];
    cambiarDia(dia, nuevo);
    setEditando(null);
  }

  async function guardar() {
    if (usuario === null) return;
    const vacio = dias.findIndex((d) => d.length === 0);
    if (vacio >= 0) {
      setError(`El Día ${vacio + 1} no tiene ejercicios: agregale uno o quitalo.`);
      return;
    }
    setError("");
    setGuardando(true);
    try {
      const res = await apiFetch(`/proposals/manual`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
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
        borrarBorrador(usuario, continua);
        // Navegación completa, como al generar con la IA (en producción el router a veces no la abría).
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a propósito, ver arriba
        window.location.assign("/entrenar");
        return; // el botón queda bloqueado hasta que cambia la página
      }
      setError(await readError(res));
    } catch {
      setError("No se pudo conectar con el servidor");
    }
    setGuardando(false);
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
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a propósito, ver `guardar`
      window.location.assign("/");
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo conectar con el servidor");
    }
  }

  return (
    <main className="flex flex-1 flex-col">
      <Franja
        aros="amarillo"
        volver={{ href: "/" }}
        titulo={anterior ? `Armá la semana ${anterior.week_number}` : "Rutina manual"}
        subtitulo={`${dias.length} ${dias.length === 1 ? "día" : "días"} · ${total} ${total === 1 ? "ejercicio" : "ejercicios"}`}
        compacta
      />
      <div className="mx-auto w-full max-w-xl px-4 pt-5 pb-32">
        <ol className="m-0 grid list-none gap-3 p-0">
          {dias.map((dia, n) => {
            const deAntes = origen[n] === null ? undefined : anterior?.days[origen[n]];
            const hechoAntes = new Map(deAntes?.map((e) => [e.catalog_id, e.done]));
            return (
              <li key={n}>
                <section aria-label={`Día ${n + 1}`} className="rounded-2xl bg-card px-4 pt-3 pb-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="my-0 text-3xl">Día {n + 1}</h2>
                    {dias.length > 1 && (
                      <button
                        type="button"
                        aria-label={`Quitar Día ${n + 1}`}
                        onClick={() => (dia.length ? setQuitando(n) : cambiar(quitarDia(rutina, n)))}
                        className="-mr-2 min-h-11 rounded-full px-3 text-sm text-muted-foreground outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
                      >
                        Quitar día
                      </button>
                    )}
                  </div>
                  {dia.length === 0 ? (
                    <p className="mt-1 mb-0 text-muted-foreground">Todavía no tiene ejercicios</p>
                  ) : (
                    <>
                      <div className={`${COLUMNAS} mt-1 pb-1 text-xs text-muted-foreground`} aria-hidden="true">
                        <span>Ejercicio</span>
                        <span className="text-right">Series</span>
                        <span className="text-right">Reps</span>
                        <span className="text-right">Kg</span>
                      </div>
                      <ol className="m-0 list-none p-0">
                        {dia.map((item, i) => {
                          const ejercicio = porId.get(item.id);
                          if (!ejercicio) return null;
                          return (
                            <li key={item.id} className="border-t border-border">
                              <button
                                type="button"
                                aria-label={`Editar ${ejercicio.name}`}
                                onClick={() => setEditando({ ejercicio, dia: n, posicion: i })}
                                className={`${COLUMNAS} min-h-12 w-full rounded-lg py-2 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50`}
                              >
                                <span className="min-w-0 leading-tight">
                                  {ejercicio.name}
                                  {hechoAntes.has(item.id) && (
                                    <span className="mt-0.5 block text-sm text-muted-foreground">
                                      Semana pasada: {textoHecho(hechoAntes.get(item.id) ?? [])}
                                    </span>
                                  )}
                                </span>
                                <span className={NUMERO}>{item.sets}</span>
                                <span className={NUMERO}>
                                  {item.amount}
                                  <span className="text-xs font-medium">{UNIDAD[ejercicio.kind]}</span>
                                </span>
                                <span className={NUMERO}>{item.weight === null ? "—" : item.weight.toLocaleString("es-AR")}</span>
                              </button>
                            </li>
                          );
                        })}
                      </ol>
                    </>
                  )}
                  {dia.length < MAX_EJERCICIOS_POR_DIA ? (
                    <Button
                      variant="outline"
                      size="xl"
                      type="button"
                      className="mt-3 w-full"
                      aria-label={`Agregar ejercicio al Día ${n + 1}`}
                      onClick={() => setEligiendo(n)}
                    >
                      <Plus aria-hidden="true" />
                      Agregar ejercicio
                    </Button>
                  ) : (
                    <p className="mt-3 mb-0 text-center text-sm text-muted-foreground">
                      Llegaste al máximo de {MAX_EJERCICIOS_POR_DIA} ejercicios por día.
                    </p>
                  )}
                </section>
              </li>
            );
          })}
        </ol>

        {dias.length < MAX_DIAS ? (
          <button
            type="button"
            onClick={() => cambiar(agregarDia(rutina))}
            className="mt-3 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-input font-medium outline-none hover:bg-card focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <Plus className="size-5" aria-hidden="true" />
            Agregar día
          </button>
        ) : (
          <p className="text-center text-sm text-muted-foreground">Llegaste al máximo de {MAX_DIAS} días.</p>
        )}
        {total > 0 && (
          <button
            type="button"
            onClick={() => setDescartando(true)}
            className="mx-auto mt-4 block rounded-full px-4 py-2 text-sm font-medium text-destructive outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {anterior ? "Descartar semana" : "Descartar rutina"}
          </button>
        )}
      </div>

      {/* Fijo abajo, apoyado sobre la barra de navegación, como Aceptar y Descartar en la propuesta. */}
      <div className="fixed inset-x-0 bottom-[calc(var(--alto-barra)+1px+env(safe-area-inset-bottom))] z-30 border-t border-border bg-card">
        <div className="mx-auto max-w-xl px-4 pt-3 pb-8">
          {error && <ErrorMessage>{error}</ErrorMessage>}
          <Button size="xl" type="button" className="w-full" onClick={guardar} disabled={guardando || total === 0}>
            {guardando ? "Guardando…" : anterior ? "Guardar semana" : "Guardar rutina"}
          </Button>
        </div>
      </div>

      {eligiendo !== null && !editando && (
        <ElegirEjercicio
          catalogo={catalogo}
          usados={new Set(dias[eligiendo].map((e) => e.id))}
          onElegir={(ejercicio) => setEditando({ ejercicio, dia: eligiendo, posicion: null })}
          onCerrar={() => setEligiendo(null)}
        />
      )}
      {editando && (
        <Editor
          editando={editando}
          dia={dias[editando.dia]}
          onCerrar={() => setEditando(null)}
          onMover={(hacia) => editando.posicion !== null && mover(editando.dia, editando.posicion, hacia)}
          onCambiar={(nuevo) => {
            cambiarDia(editando.dia, nuevo);
            setEditando(null);
            setEligiendo(null);
          }}
        />
      )}
      <Confirmar
        abierto={quitando !== null}
        titulo={`¿Quitar el Día ${(quitando ?? 0) + 1}?`}
        texto="Se van sus ejercicios de esta planilla. Los días que siguen se corren un lugar."
        accion="Quitar"
        onConfirmar={() => {
          if (quitando !== null) cambiar(quitarDia(rutina, quitando));
          setQuitando(null);
        }}
        onCancelar={() => setQuitando(null)}
      />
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

const COLUMNAS = "grid grid-cols-[minmax(0,1fr)_2.75rem_3.25rem_3rem] items-center gap-x-1";
const NUMERO = "text-right font-heading text-xl font-bold whitespace-nowrap";

// El editor de un ejercicio, nuevo o ya en el día: lo guarda, lo mueve o lo quita.
function Editor({
  editando: { ejercicio, dia: numero, posicion },
  dia,
  onCerrar,
  onMover,
  onCambiar,
}: {
  editando: { ejercicio: EjercicioCatalogo; dia: number; posicion: number | null };
  dia: ItemArmado[];
  onCerrar: () => void;
  onMover: (hacia: number) => void;
  onCambiar: (dia: ItemArmado[]) => void;
}) {
  if (posicion === null) {
    return (
      <EditarSeries
        ejercicio={ejercicio}
        item={null}
        accion={`Agregar al Día ${numero + 1}`}
        onCerrar={onCerrar}
        onGuardar={(item) => onCambiar([...dia, item])}
      />
    );
  }
  return (
    <EditarSeries
      ejercicio={ejercicio}
      item={dia[posicion]}
      accion="Guardar"
      onCerrar={onCerrar}
      onGuardar={(item) => onCambiar(dia.map((e, i) => (i === posicion ? item : e)))}
      onSubir={posicion > 0 ? () => onMover(posicion - 1) : undefined}
      onBajar={posicion < dia.length - 1 ? () => onMover(posicion + 1) : undefined}
      onQuitar={() => onCambiar(dia.filter((_, i) => i !== posicion))}
    />
  );
}
