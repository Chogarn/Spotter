"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";

import { CampoAcceso, CampoContrasena } from "@/components/Acceso";
import { CodigoDiscos, LARGO_CODIGO, ReenviarCodigo } from "@/components/CodigoDiscos";
import { ErrorMessage } from "@/components/ErrorMessage";
import { Button } from "@/components/ui/button";
import { apiFetch, readError } from "@/lib/api";
import { borrarPendiente, type CodigoPendiente, guardarPendiente, usePendiente } from "@/lib/codigoPendiente";
import { cn } from "cn";

// Cambiar el correo: una fila de la tarjeta de Cuenta que se abre con dos campos (el correo nuevo y
// la contraseña). El servidor manda un código al correo NUEVO; la cuenta sigue con el viejo hasta que
// se escribe acá mismo (decisión 168). Al confirmarlo se cierran todas las sesiones y se entra con el correo nuevo.
export function CambiarCorreo() {
  const [abierto, setAbierto] = useState(false);
  const [nuevo, setNuevo] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [listo, setListo] = useState(false);
  const pendiente = usePendiente("cambiar-correo");

  function cerrar() {
    setAbierto(false);
    setNuevo("");
    setContrasena("");
    setError("");
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setEnviando(true);
    try {
      const res = await apiFetch(`/auth/change-email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ new_email: nuevo, password: contrasena }),
      });
      if (res.ok) {
        guardarPendiente("cambiar-correo", nuevo);
        cerrar();
      } else {
        setError(await readError(res));
      }
    } catch {
      setError("No se pudo conectar con el servidor");
    }
    setEnviando(false);
  }

  if (listo) {
    return (
      <div className="border-t border-border py-3 first:border-t-0">
        <p role="status" className="mt-0 mb-3 rounded-xl bg-disco-verde/15 px-3 py-2 text-sm">
          Listo, confirmaste tu correo nuevo. Por seguridad se cerraron tus sesiones.
        </p>
        <Button type="button" size="xl" className="w-full" onClick={() => window.location.replace("/login")}>
          Iniciar sesión
        </Button>
      </div>
    );
  }

  if (pendiente) {
    return (
      <ConfirmarCorreoNuevo
        pendiente={pendiente}
        alConfirmar={() => {
          setListo(true);
          borrarPendiente("cambiar-correo");
        }}
      />
    );
  }

  return (
    <div className="border-t border-border first:border-t-0">
      <button
        type="button"
        onClick={() => {
          if (abierto) cerrar();
          else setAbierto(true);
        }}
        aria-expanded={abierto}
        className="flex min-h-12 w-full items-center justify-between gap-2 rounded-xl text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <span>Cambiar correo</span>
        <ChevronDown aria-hidden="true" className={cn("size-4 shrink-0 text-muted-foreground transition-transform", abierto && "rotate-180")} />
      </button>

      {abierto && (
        <form onSubmit={enviar} className="pt-2 pb-3">
          <CampoAcceso
            id="correo-nuevo"
            etiqueta="Correo nuevo"
            type="email"
            autoComplete="email"
            placeholder="vos@correo.com"
            required
            value={nuevo}
            onChange={(e) => setNuevo(e.target.value)}
          />
          <CampoContrasena
            id="contrasena-cambiar-correo"
            etiqueta="Tu contraseña"
            autoComplete="current-password"
            required
            value={contrasena}
            onChange={(e) => setContrasena(e.target.value)}
          />
          <p className="-mt-2 mb-4 text-xs text-muted-foreground">
            Al confirmar el correo nuevo se cierran tus sesiones y entrás con él.
          </p>
          {error && <ErrorMessage>{error}</ErrorMessage>}
          <div className="grid grid-cols-[1fr_1.4fr] gap-2">
            <Button type="button" variant="outline" size="xl" onClick={cerrar} disabled={enviando}>
              Cancelar
            </Button>
            <Button type="submit" size="xl" disabled={enviando}>
              {enviando ? "Enviando..." : "Enviar código"}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

// El segundo paso: el código que llegó al correo nuevo.
function ConfirmarCorreoNuevo({ pendiente, alConfirmar }: { pendiente: CodigoPendiente; alConfirmar: () => void }) {
  const { email, enviado } = pendiente;
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function confirmar(elCodigo: string) {
    if (enviando) return;
    if (elCodigo.length < LARGO_CODIGO) return setError("Escribí los 6 números.");
    setError("");
    setEnviando(true);
    try {
      const res = await apiFetch(`/auth/confirm-email-change`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: elCodigo }),
      });
      if (res.ok) return alConfirmar();
      setError(await readError(res));
    } catch {
      setError("No se pudo conectar con el servidor");
    }
    setEnviando(false);
  }

  async function reenviar(): Promise<string | null> {
    try {
      const res = await apiFetch(`/auth/resend-email-change`, { method: "POST" });
      if (!res.ok) return await readError(res);
    } catch {
      return "No se pudo conectar con el servidor";
    }
    setCodigo("");
    setError("");
    guardarPendiente("cambiar-correo", email);
    return null;
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        confirmar(codigo);
      }}
      className="border-t border-border py-3 first:border-t-0"
    >
      <p className="mt-0 mb-3">
        Escribí el código que mandamos a <b className="wrap-anywhere">{email}</b>
      </p>
      <CodigoDiscos
        id="codigo-correo-nuevo"
        valor={codigo}
        alCambiar={(nuevo) => {
          setCodigo(nuevo);
          setError("");
          if (nuevo.length === LARGO_CODIGO && nuevo !== codigo) confirmar(nuevo);
        }}
        error={error}
        ocupado={enviando}
      />
      <p className="-mt-1 mb-3 text-xs text-muted-foreground">
        Al confirmarlo se cierran tus sesiones y entrás con el correo nuevo.
      </p>
      <div className="grid grid-cols-[1fr_1.4fr] gap-2">
        <Button type="button" variant="outline" size="xl" onClick={() => borrarPendiente("cambiar-correo")} disabled={enviando}>
          Cancelar
        </Button>
        <Button type="submit" size="xl" disabled={enviando}>
          {enviando ? "Confirmando..." : "Confirmar"}
        </Button>
      </div>
      <ReenviarCodigo enviado={enviado} alReenviar={reenviar} />
    </form>
  );
}
