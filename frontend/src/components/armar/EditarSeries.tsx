"use client";

import { ArrowDown, ArrowUp, ChevronLeft, Minus, Plus, Trash2 } from "lucide-react";
import { useId, useState } from "react";

import { EQUIPO } from "@/components/CambiarEjercicio";
import { InfoEjercicio } from "@/components/InfoEjercicio";
import { Button } from "@/components/ui/button";
import { type EjercicioCatalogo, itemInicial, type ItemArmado, MEDIDA, MUSCULO } from "@/lib/armar";

// Pantalla completa con los números de un ejercicio. Todas las series son iguales (decisión 160). Si el
// ejercicio ya está en el día, también se mueve o se quita desde acá.
export function EditarSeries({
  ejercicio,
  item,
  accion,
  onGuardar,
  onCerrar,
  onSubir,
  onBajar,
  onQuitar,
}: {
  ejercicio: EjercicioCatalogo;
  item: ItemArmado | null; // vacío: recién elegido
  accion: string;
  onGuardar: (item: ItemArmado) => void;
  onCerrar: () => void;
  onSubir?: () => void; // vacío: ya es el primero
  onBajar?: () => void;
  onQuitar?: () => void; // vacío: todavía no está en el día
}) {
  const [valores, setValores] = useState(() => item ?? itemInicial(ejercicio));
  const medida = MEDIDA[ejercicio.kind];
  const cambiar = (cambio: Partial<ItemArmado>) => setValores((v) => ({ ...v, ...cambio }));

  return (
    <div className="fixed inset-0 z-[90] overflow-y-auto bg-background">
      <div className="mx-auto flex min-h-full w-full max-w-md flex-col px-4 pt-4 pb-6">
        <div className="flex items-start gap-2">
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Volver"
            className="flex size-10 shrink-0 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <ChevronLeft className="size-6" aria-hidden="true" />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="mt-1 mb-0 text-3xl leading-none">{ejercicio.name}</h1>
            <p className="mt-1 mb-0 text-sm text-muted-foreground">
              {MUSCULO[ejercicio.primary_muscle]} · {EQUIPO[ejercicio.equipment] ?? ejercicio.equipment}
            </p>
          </div>
          <InfoEjercicio nombre={ejercicio.name} comoHacerlo={ejercicio.how_to} porQue={null} />
        </div>

        <div className="mt-6 grid gap-1 rounded-2xl bg-card px-4 py-2">
          <CampoNumero etiqueta="Series" valor={valores.sets} min={1} max={10} paso={1}
            onChange={(v) => cambiar({ sets: v ?? 1 })} />
          <CampoNumero etiqueta={medida.etiqueta} valor={valores.amount} min={1} max={medida.max} paso={medida.paso}
            onChange={(v) => cambiar({ amount: v ?? 1 })} />
          {ejercicio.weight_step !== null && (
            <CampoNumero etiqueta="Peso (kg)" valor={valores.weight} min={0.5} max={500} paso={ejercicio.weight_step}
              opcional onChange={(v) => cambiar({ weight: v })} />
          )}
          {ejercicio.kind !== "cardio" && (
            <CampoNumero etiqueta="Descanso (s)" valor={valores.rest} min={0} max={600} paso={15}
              onChange={(v) => cambiar({ rest: v ?? 0 })} />
          )}
        </div>
        {ejercicio.weight_step !== null && (
          <p className="text-sm text-muted-foreground">
            El peso es opcional: lo podés dejar vacío y ajustarlo al entrenar.
          </p>
        )}

        {onQuitar && (
          <div className="mt-4 mb-6 flex flex-wrap gap-2">
            <Button type="button" variant="outline" disabled={!onSubir} onClick={onSubir}>
              <ArrowUp aria-hidden="true" />
              Subir
            </Button>
            <Button type="button" variant="outline" disabled={!onBajar} onClick={onBajar}>
              <ArrowDown aria-hidden="true" />
              Bajar
            </Button>
            <Button type="button" variant="outline" className="ml-auto text-destructive" onClick={onQuitar}>
              <Trash2 aria-hidden="true" />
              Quitar
            </Button>
          </div>
        )}

        <Button size="xl" type="button" className="mt-auto w-full" onClick={() => onGuardar(valores)}>
          {accion}
        </Button>
      </div>
    </div>
  );
}

// Un número con − y +, que también se puede escribir. Mientras se escribe algo que no vale, se
// conserva el último número válido, y al salir del campo se vuelve a mostrar ese.
function CampoNumero({
  etiqueta,
  valor,
  min,
  max,
  paso,
  opcional = false,
  onChange,
}: {
  etiqueta: string;
  valor: number | null;
  min: number;
  max: number;
  paso: number;
  opcional?: boolean; // se puede dejar vacío, y bajar del mínimo lo vacía
  onChange: (v: number | null) => void;
}) {
  const id = useId();
  const [texto, setTexto] = useState<string | null>(null);

  function escribir(t: string) {
    setTexto(t);
    if (t.trim() === "") {
      if (opcional) onChange(null);
      return;
    }
    const n = Number(t.replace(",", "."));
    if (Number.isFinite(n) && n >= min && n <= max && (opcional || Number.isInteger(n))) onChange(n);
  }

  function sumar(sentido: 1 | -1) {
    setTexto(null);
    const n = (valor ?? 0) + sentido * paso;
    onChange(opcional && n < min ? null : Math.min(max, Math.max(min, n)));
  }

  const boton =
    "flex size-11 shrink-0 items-center justify-center rounded-full bg-muted outline-none hover:bg-border focus-visible:ring-3 focus-visible:ring-ring/50";
  return (
    <div className="flex items-center gap-2 py-1.5">
      <label htmlFor={id} className="flex-1">
        {etiqueta}
      </label>
      <button type="button" className={boton} aria-label={`Bajar ${etiqueta}`} onClick={() => sumar(-1)}>
        <Minus className="size-5" aria-hidden="true" />
      </button>
      <input
        id={id}
        type="text"
        inputMode={opcional ? "decimal" : "numeric"}
        placeholder="—"
        value={texto ?? (valor === null ? "" : String(valor).replace(".", ","))}
        onFocus={(e) => e.target.select()}
        onChange={(e) => escribir(e.target.value)}
        onBlur={() => setTexto(null)}
        className="h-11 w-18 rounded-xl bg-transparent text-center font-heading text-2xl font-bold outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      />
      <button type="button" className={boton} aria-label={`Subir ${etiqueta}`} onClick={() => sumar(1)}>
        <Plus className="size-5" aria-hidden="true" />
      </button>
    </div>
  );
}
