"use client";

import Link from "next/link";
import { useState } from "react";

import { CampoAcceso, CampoContrasena, PantallaAcceso } from "@/components/Acceso";
import { CodigoDiscos, LARGO_CODIGO, ReenviarCodigo } from "@/components/CodigoDiscos";
import { ErrorMessage } from "@/components/ErrorMessage";
import { Button } from "@/components/ui/button";
import { API, readError } from "@/lib/api";
import { borrarPendiente, type CodigoPendiente, guardarPendiente, usePendiente } from "@/lib/codigoPendiente";

// Pide el código. La respuesta es siempre la misma: no dice si el correo tiene una cuenta.
async function pedirCodigo(email: string): Promise<string | null> {
  try {
    const res = await fetch(`${API}/auth/forgot-password`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    if (!res.ok) return await readError(res);
  } catch {
    return "No se pudo conectar con el servidor";
  }
  guardarPendiente("recuperar", email);
  return null;
}

// Recuperar la cuenta (decisiones 81 y 168): se pide el correo y, si tiene una cuenta, llega un código
// de 6 números. En el segundo paso se escribe ese código junto con la contraseña nueva.
export default function RecuperarPage() {
  const pendiente = usePendiente("recuperar");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [listo, setListo] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setEnviando(true);
    setError((await pedirCodigo(email)) ?? "");
    setEnviando(false);
  }

  if (listo) {
    return (
      <PantallaAcceso titulo="Listo" bajada="Ya podés entrar con tu contraseña nueva." disco="rojo">
        <Button size="xl" className="w-full" nativeButton={false} render={<Link href="/login" />}>
          Iniciar sesión
        </Button>
      </PantallaAcceso>
    );
  }

  if (pendiente) {
    return (
      <ElegirContrasena
        pendiente={pendiente}
        alTerminar={() => {
          setListo(true);
          borrarPendiente("recuperar");
        }}
      />
    );
  }

  return (
    <PantallaAcceso titulo="Recuperar cuenta" bajada="Te mandamos un código por correo." disco="rojo">
      <form onSubmit={enviar}>
        <CampoAcceso
          id="email"
          etiqueta="Email"
          type="email"
          autoComplete="email"
          placeholder="vos@correo.com"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        {error && <ErrorMessage>{error}</ErrorMessage>}
        <Button type="submit" size="xl" className="mt-2 w-full" disabled={enviando}>
          {enviando ? "Enviando..." : "Enviar código"}
        </Button>
      </form>
      <p className="mt-5 text-center">
        <Link href="/login" className="font-medium text-foreground">Volver a iniciar sesión</Link>
      </p>
    </PantallaAcceso>
  );
}

// Al guardar NO inicia sesión: se entra con la contraseña nueva, y las sesiones que hubiera abiertas
// se cierran.
function ElegirContrasena({ pendiente, alTerminar }: { pendiente: CodigoPendiente; alTerminar: () => void }) {
  const { email, enviado } = pendiente;
  const [codigo, setCodigo] = useState("");
  const [nueva, setNueva] = useState("");
  const [repetida, setRepetida] = useState("");
  const [errorCodigo, setErrorCodigo] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setErrorCodigo("");
    setError("");
    // Todo se revisa antes de mandarlo: así un descuido no gasta uno de los 5 intentos del código.
    if (codigo.length < LARGO_CODIGO) return setErrorCodigo("Escribí los 6 números.");
    if (nueva.length < 8) return setError("La contraseña tiene que tener al menos 8 caracteres.");
    if (nueva !== repetida) return setError("Las contraseñas no coinciden.");
    setEnviando(true);
    try {
      const res = await fetch(`${API}/auth/reset-password`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code: codigo, new_password: nueva }),
      });
      if (res.ok) return alTerminar();
      if (res.status === 400) setErrorCodigo(await readError(res));
      else setError(await readError(res));
    } catch {
      setError("No se pudo conectar con el servidor");
    }
    setEnviando(false);
  }

  return (
    <PantallaAcceso titulo="Contraseña nueva" bajada="Escribí el código y elegí una nueva." disco="rojo">
      <form onSubmit={guardar} noValidate>
        <p className="mt-0 mb-4">
          Si <b className="wrap-anywhere">{email}</b> tiene una cuenta, le mandamos un código.
        </p>
        <CodigoDiscos
          id="codigo"
          valor={codigo}
          alCambiar={(nuevo) => {
            setCodigo(nuevo);
            setErrorCodigo("");
          }}
          error={errorCodigo}
          ocupado={enviando}
        />
        <CampoContrasena
          id="nueva"
          etiqueta="Contraseña nueva"
          autoComplete="new-password"
          placeholder="Mínimo 8 caracteres"
          maxLength={128}
          value={nueva}
          onChange={(e) => setNueva(e.target.value)}
        />
        <CampoContrasena
          id="repetida"
          etiqueta="Repetila"
          autoComplete="new-password"
          maxLength={128}
          value={repetida}
          onChange={(e) => setRepetida(e.target.value)}
        />
        {error && <ErrorMessage>{error}</ErrorMessage>}
        <Button type="submit" size="xl" className="mt-2 w-full" disabled={enviando}>
          {enviando ? "Guardando..." : "Guardar contraseña"}
        </Button>
      </form>
      <ReenviarCodigo
        enviado={enviado}
        alReenviar={async () => {
          const fallo = await pedirCodigo(email);
          if (!fallo) {
            setCodigo("");
            setErrorCodigo("");
          }
          return fallo;
        }}
      />
      <p className="mt-5 text-center">
        <button type="button" onClick={() => borrarPendiente("recuperar")} className="font-medium text-foreground">
          Usar otro correo
        </button>
      </p>
    </PantallaAcceso>
  );
}
