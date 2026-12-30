"use client";

import { useEffect, useState } from "react";

import { ErrorMessage } from "@/components/ErrorMessage";
import { cn } from "cn";

export const LARGO_CODIGO = 6;
const ESPERA_SEGUNDOS = 60; // el servidor pide un minuto entre un correo y otro

// El código de 6 números del correo (decisión 168): cada número carga un disco. Son seis discos
// dibujados con un solo campo invisible encima: así andan pegar, borrar y el código que sugiere el
// teclado del teléfono.
export function CodigoDiscos({
  id,
  valor,
  alCambiar,
  error,
  listo = false,
  ocupado = false,
}: {
  id: string;
  valor: string;
  alCambiar: (codigo: string) => void;
  error?: string;
  listo?: boolean;
  ocupado?: boolean;
}) {
  const [enfocado, setEnfocado] = useState(false);
  return (
    <div className="mb-4">
      <label htmlFor={id} className="mb-2 block text-sm font-medium">
        Código de 6 números
      </label>
      <div className="relative">
        <div aria-hidden="true" className="grid grid-cols-6 gap-1.5">
          {Array.from({ length: LARGO_CODIGO }, (_, i) => (
            <span
              key={i}
              className={cn(
                "flex aspect-square items-center justify-center rounded-full border-2 font-heading text-3xl leading-none font-bold transition-colors",
                i < valor.length
                  ? listo
                    ? "border-disco-verde bg-disco-verde text-white"
                    : error
                      ? "border-disco-rojo bg-disco-rojo text-white"
                      : "border-disco-azul bg-disco-azul text-white"
                  : "border-dashed border-input",
                enfocado && i === valor.length && "border-solid border-disco-azul ring-3 ring-ring/30",
              )}
            >
              {valor[i] ?? ""}
            </span>
          ))}
        </div>
        <input
          id={id}
          value={valor}
          // Sin maxLength: cortaría un código pegado con espacios antes de limpiarlo.
          onChange={(e) => {
            const numeros = e.target.value.replace(/\D/g, "");
            // Con un código equivocado a la vista, seguir escribiendo empieza uno nuevo.
            const desde = error && numeros.length > LARGO_CODIGO ? LARGO_CODIGO : 0;
            alCambiar(numeros.slice(desde, desde + LARGO_CODIGO));
          }}
          onFocus={() => setEnfocado(true)}
          onBlur={() => setEnfocado(false)}
          readOnly={ocupado || listo}
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          aria-invalid={!!error}
          className="absolute inset-0 size-full cursor-text text-base opacity-0"
        />
      </div>
      {error && (
        <div className="mt-3">
          <ErrorMessage>{error}</ErrorMessage>
        </div>
      )}
    </div>
  );
}

// "Reenviar código", con la espera de un minuto. Cuenta desde la hora del envío: sigue bien aunque la
// persona se haya ido a mirar el correo.
export function ReenviarCodigo({
  enviado,
  alReenviar,
}: {
  enviado: number;
  alReenviar: () => Promise<string | null>; // el error, o null si salió bien
}) {
  const [ahora, setAhora] = useState(enviado);
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState("");
  const [error, setError] = useState("");
  const faltan = Math.min(ESPERA_SEGUNDOS, Math.ceil((enviado + ESPERA_SEGUNDOS * 1000 - ahora) / 1000));

  useEffect(() => {
    const reloj = setInterval(() => setAhora(Date.now()), 500);
    return () => clearInterval(reloj);
  }, []);

  async function reenviar() {
    setAviso("");
    setError("");
    setEnviando(true);
    const fallo = await alReenviar();
    if (fallo) setError(fallo);
    else setAviso("Te mandamos otro código. El anterior ya no sirve.");
    setEnviando(false);
  }

  return (
    <div className="mt-4 text-center text-sm text-muted-foreground">
      {faltan > 0 ? (
        <p className="m-0 py-2">
          Reenviar código en {Math.floor(faltan / 60)}:{String(faltan % 60).padStart(2, "0")}
        </p>
      ) : (
        <button
          type="button"
          onClick={reenviar}
          disabled={enviando}
          className="rounded-lg px-3 py-2 font-medium text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {enviando ? "Enviando..." : "Reenviar código"}
        </button>
      )}
      {aviso && <p role="status" className="m-0">{aviso}</p>}
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <p className="mt-1 mb-0">Vence en 15 minutos. Mirá también en spam.</p>
    </div>
  );
}
