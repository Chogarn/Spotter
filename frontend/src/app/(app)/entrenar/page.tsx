"use client";

import { nombreCorto, tituloDia } from "@/lib/format";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { BotonDelDia, diaQueToca } from "@/components/BotonDelDia";
import { CerrarSemana } from "@/components/CerrarSemana";
import { Disco, estadoDia } from "@/components/Disco";
import { Festejo } from "@/components/Festejo";
import { OpcionesSiguiente, useUltimaSemana } from "@/components/SiguienteSemana";
import { readError, apiFetch, type Week, type WeekDetail } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ErrorMessage";
import { Franja } from "@/components/Franja";
import { CargandoDiscos } from "@/components/Cargando";

// Entrenar (`/entrenar`, decisiones 42 y 51): la semana en curso. Con una semana activa muestra el
// día que toca y el progreso; sin semana activa, la propuesta pendiente y "Generar rutina".
export default function Entrenar() {
  const [cargando, setCargando] = useState(true);
  // La semana activa con sus días, o null si no hay.
  const [semana, setSemana] = useState<WeekDetail | null>(null);
  // La semana activa resumida: trae el día empezado y si está detenido (decisión 124).
  const [activa, setActiva] = useState<Week | null>(null);
  // Id de la propuesta que quedó pendiente (se puede volver a ver), si hay una.
  const [pendiente, setPendiente] = useState<number | null>(null);
  const [error, setError] = useState("");

  // Subir `recarga` vuelve a pedir todo (por ejemplo, después de cerrar la semana).
  const [recarga, setRecarga] = useState(0);

  useEffect(() => {
    async function cargar() {
      const activa = await apiFetch(`/weeks/active`);
      if (activa.status === 404) return setSemana(null); // la semana pudo haberse cerrado
      if (!activa.ok) throw new Error(await readError(activa));
      const resumen: Week = await activa.json();
      const detalle = await apiFetch(`/weeks/${resumen.id}`);
      if (!detalle.ok) throw new Error(await readError(detalle));
      setActiva(resumen);
      setSemana(await detalle.json());
    }
    cargar()
      .catch((e) => setError(e instanceof Error ? e.message : "No se pudo conectar con el servidor"))
      .finally(() => setCargando(false));
  }, [recarga]);

  useEffect(() => {
    apiFetch(`/proposals/pending`)
      .then(async (res) => {
        if (res.ok) setPendiente((await res.json()).id);
        else if (res.status === 404) setPendiente(null);
        else setError(await readError(res));
      })
      .catch(() => setError("No se pudo conectar con el servidor"));
  }, [recarga]);

  return (
    <main className="flex flex-1 flex-col">
      {/* La franja amarilla acompaña hasta que se empieza el día: el modo entrenar va sin adornos (decisión 79). */}
      <Franja
        titulo="Entrenar"
        aros="amarillo"
        subtitulo={semana ? `${nombreCorto(semana.routine_name)} · semana ${semana.number}` : undefined}
      />
      <div className="mx-auto w-full max-w-xl px-4 pt-5">
        {error && <ErrorMessage>{error}</ErrorMessage>}
        {cargando && <CargandoDiscos />}
        {!cargando && semana && <SemanaActiva semana={semana} activa={activa} onCerrada={() => setRecarga((n) => n + 1)} />}
        {!cargando && !semana && (
          <SinSemana pendiente={pendiente} onConflict={() => setRecarga((n) => n + 1)} />
        )}
      </div>
    </main>
  );
}

function SemanaActiva({
  semana,
  activa,
  onCerrada,
}: {
  semana: WeekDetail;
  activa: Week | null;
  onCerrada: () => void;
}) {
  const pendientes = semana.days.filter((d) => d.state !== "completed");
  const proximo = diaQueToca(semana.days, activa);

  return (
    <>
      <section className="rounded-2xl bg-card p-5">
        {proximo ? (
          <>
            <p className="m-0 text-sm text-muted-foreground">Te toca</p>
            <h2 className="mt-0 mb-0 text-6xl">Día {proximo.day_index}</h2>
            <p className="mt-0 mb-4 text-xl text-muted-foreground">{tituloDia(proximo.title)}</p>
            <BotonDelDia weekId={semana.id} dayIndex={proximo.day_index} activa={activa} />
          </>
        ) : (
          <>
            <h2 className="m-0 text-4xl">Completaste los {semana.days.length} días</h2>
            <p className="mt-1 mb-4 text-muted-foreground">
              {semana.manual
                ? "Cerrá la semana para armar la siguiente a partir de esta."
                : "Cerrá la semana para que la IA arme la siguiente con lo que hiciste."}
            </p>
            <CerrarSemana weekId={semana.id} propia={semana.manual} pendientes={[]} destacado onCerrada={onCerrada} />
          </>
        )}
      </section>

      <h2 className="text-lg">Días de la semana</h2>
      <ul className="m-0 grid list-none gap-2 p-0">
        {semana.days.map((d) => (
          <li key={d.day_index}>
            <Link
              href={`/semanas/${semana.id}/dia/${d.day_index}`}
              className="flex items-center gap-3 rounded-xl bg-card px-4 py-3 no-underline hover:bg-muted"
            >
              <Disco estado={estadoDia[d.state]} hoy={d.day_index === proximo?.day_index} />
              <span className="flex-1">
                <span className="block font-medium">Día {d.day_index}</span>
                <span className="block text-sm text-muted-foreground">{tituloDia(d.title)}</span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>

      {proximo && (
        <div className="mt-6">
          <CerrarSemana
            weekId={semana.id}
            propia={semana.manual}
            pendientes={pendientes.map((d) => d.day_index)}
            onCerrada={onCerrada}
          />
        </div>
      )}
    </>
  );
}

function SinSemana({ pendiente, onConflict }: { pendiente: number | null; onConflict: () => void }) {
  const ultima = useUltimaSemana();

  if (ultima === undefined) return <CargandoDiscos />;

  return (
    <>
      {/* La misma tarjeta que en Inicio: el festejo, el título y las dos opciones juntos. */}
      <section className="mb-4 rounded-2xl border-2 border-disco-tinta bg-card p-5">
        {ultima ? (
          <>
            <Festejo />
            <h2 className="mt-0 mb-4 text-4xl">Semana {ultima.semana.number} completada</h2>
          </>
        ) : (
          <h2 className="mt-0 mb-4 text-4xl">Armá tu próxima semana</h2>
        )}
        <OpcionesSiguiente ultima={ultima} onConflict={onConflict} />
      </section>
      {pendiente !== null && (
        <section className="my-4 rounded-2xl border-2 border-disco-amarillo bg-card p-4">
          <p className="m-0 font-medium">Tenés una propuesta sin revisar</p>
          <p className="mt-1 mb-3 text-sm text-muted-foreground">
            Revisala y aceptala o descartala antes de generar otra.
          </p>
          <Button variant="outline" nativeButton={false} render={<Link href={`/rutina/propuesta/${pendiente}`} />}>
            Ver propuesta
          </Button>
        </section>
      )}
    </>
  );
}
