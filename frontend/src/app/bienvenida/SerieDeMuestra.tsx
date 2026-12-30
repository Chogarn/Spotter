"use client";

import { useEffect, useState } from "react";

import { cn } from "cn";

const DESCANSO = 90;
const VUELTA = 2 * Math.PI * 36;

// Muestra de la Bienvenida (decisión 167): cuatro series que se tocan y un descanso que arranca al
// marcar una, como en el modo entrenar. Es un ejemplo: no guarda nada.
export function SerieDeMuestra() {
  const [hechas, setHechas] = useState([true, true, false, false]);
  const [quedan, setQuedan] = useState(65);
  // Hasta que la persona toca una serie, el reloj queda quieto.
  const [corriendo, setCorriendo] = useState(false);

  useEffect(() => {
    if (!corriendo || quedan === 0) return;
    const espera = setTimeout(() => setQuedan(quedan - 1), 1000);
    return () => clearTimeout(espera);
  }, [corriendo, quedan]);

  function tocar(i: number) {
    if (!hechas[i]) {
      setQuedan(DESCANSO);
      setCorriendo(true);
    }
    setHechas(hechas.map((hecha, k) => (k === i ? !hecha : hecha)));
  }

  return (
    <div className="grid justify-items-center gap-5 rounded-[2rem] bg-card px-3 py-5 text-card-foreground sm:p-6">
      <p className="m-0 font-heading text-2xl leading-none font-bold">Press de banca, 8 × 60 kg</p>
      <div className="flex gap-2">
        {hechas.map((hecha, i) => (
          <button
            key={i}
            type="button"
            aria-pressed={hecha}
            aria-label={`Serie ${i + 1}`}
            onClick={() => tocar(i)}
            className={cn(
              "grid size-[3.25rem] cursor-pointer place-items-center rounded-full border-4 font-heading text-2xl font-bold sm:size-15",
              hecha ? "border-disco-tinta bg-disco-rojo text-white" : "border-dashed border-muted-foreground/60",
            )}
          >
            {i + 1}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-4 font-semibold">
        <svg viewBox="0 0 100 100" aria-hidden="true" className="w-20">
          <circle cx="50" cy="50" r="36" fill="none" strokeWidth="20" className="stroke-disco-tinta" />
          <circle
            cx="50"
            cy="50"
            r="36"
            fill="none"
            strokeWidth="20"
            strokeDasharray={`${(VUELTA * quedan) / DESCANSO} ${VUELTA}`}
            transform="rotate(-90 50 50)"
            className="stroke-disco-rojo"
          />
        </svg>
        <span className="font-heading text-[2.6rem] leading-none font-bold tabular-nums">
          {Math.floor(quedan / 60)}:{String(quedan % 60).padStart(2, "0")}
        </span>
        de descanso
      </div>
    </div>
  );
}
