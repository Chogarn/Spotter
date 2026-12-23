"use client";

import { ChevronLeft, Search } from "lucide-react";
import { useState } from "react";

import { normalizar } from "@/components/BuscarEjercicio";
import { EQUIPO } from "@/components/CambiarEjercicio";
import { InfoEjercicio } from "@/components/InfoEjercicio";
import { type EjercicioCatalogo, MUSCULO } from "@/lib/armar";
import { cn } from "cn";

// Pantalla completa para elegir un ejercicio del catálogo: buscador (nombre y otros nombres) y
// filtro por músculo. Los que ya están en el día se ven, pero no se pueden repetir.
export function ElegirEjercicio({
  catalogo,
  usados,
  onElegir,
  onCerrar,
}: {
  catalogo: EjercicioCatalogo[];
  usados: Set<string>;
  onElegir: (ejercicio: EjercicioCatalogo) => void;
  onCerrar: () => void;
}) {
  const [texto, setTexto] = useState("");
  const [musculo, setMusculo] = useState("");
  // Palabra por palabra: "biceps manc" encuentra "Curl de bíceps con mancuernas".
  const palabras = normalizar(texto).split(/\s+/).filter(Boolean);
  const presentes = Object.keys(MUSCULO).filter((m) => catalogo.some((c) => c.primary_muscle === m));
  const visibles = catalogo.filter(
    (c) =>
      (!musculo || c.primary_muscle === musculo) &&
      [c.name, ...c.aliases].some((nombre) => palabras.every((p) => normalizar(nombre).includes(p))),
  );

  return (
    <div className="fixed inset-0 z-[90] overflow-y-auto bg-background">
      <div className="mx-auto w-full max-w-md px-4 pt-4 pb-10">
        <div className="mb-3 flex items-center gap-2">
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Volver"
            className="flex size-10 shrink-0 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <ChevronLeft className="size-6" aria-hidden="true" />
          </button>
          <h1 className="my-0 text-3xl">Agregar ejercicio</h1>
        </div>

        <div className="relative mb-3">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Buscar ejercicio"
            placeholder="Buscar ejercicio"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            className="h-11 w-full rounded-full border border-input bg-card pr-4 pl-11 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />
        </div>

        <div role="group" aria-label="Filtrar por músculo" className="mb-4 flex flex-wrap gap-1.5">
          {["", ...presentes].map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={musculo === m}
              onClick={() => setMusculo(m)}
              className={cn(
                "rounded-full px-3 py-1.5 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                musculo === m ? "bg-primary text-primary-foreground" : "bg-card",
              )}
            >
              {m ? MUSCULO[m] : "Todos"}
            </button>
          ))}
        </div>

        <ul className="m-0 grid list-none gap-2 p-0">
          {visibles.map((c) => {
            const usado = usados.has(c.id);
            return (
              <li key={c.id} className="flex items-center gap-2 rounded-2xl bg-card pr-3">
                <button
                  type="button"
                  disabled={usado}
                  onClick={() => onElegir(c)}
                  className="min-w-0 flex-1 rounded-2xl px-4 py-3 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-55"
                >
                  <span className="block font-medium">{c.name}</span>
                  <span className="block text-sm text-muted-foreground">
                    {MUSCULO[c.primary_muscle]} · {EQUIPO[c.equipment] ?? c.equipment}
                    {usado && " · ya está en este día"}
                  </span>
                </button>
                <InfoEjercicio nombre={c.name} comoHacerlo={c.how_to} porQue={null} />
              </li>
            );
          })}
        </ul>
        {visibles.length === 0 && (
          <p className="text-muted-foreground">Ningún ejercicio coincide. Probá con otro nombre o músculo.</p>
        )}
      </div>
    </div>
  );
}
