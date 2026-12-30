"use client";

import Link from "next/link";
import { useState } from "react";

import { CampoAcceso, CampoContrasena, PantallaAcceso } from "@/components/Acceso";
import { CodigoDiscos, LARGO_CODIGO, ReenviarCodigo } from "@/components/CodigoDiscos";
import { ErrorMessage } from "@/components/ErrorMessage";
import { PieLegal } from "@/components/PieLegal";
import { Button } from "@/components/ui/button";
import { API, readError } from "@/lib/api";
import { borrarPendiente, type CodigoPendiente, guardarPendiente, usePendiente } from "@/lib/codigoPendiente";
import { RESPONSABLE } from "@/lib/legal";

export default function RegistroPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  // Después de pedir el registro: la cuenta todavía no existe, falta el código del correo (decisiones
  // 81 y 168).
  const pendiente = usePendiente("registro");

  async function registrar(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setEnviando(true);
    try {
      const res = await fetch(`${API}/auth/register`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      if (res.ok) {
        setPassword("");
        guardarPendiente("registro", email);
      } else {
        setError(await readError(res));
      }
    } catch {
      setError("No se pudo conectar con el servidor");
    }
    setEnviando(false);
  }

  const ocupado = enviando;

  if (pendiente) return <ConfirmarCodigo pendiente={pendiente} />;

  return (
    <PantallaAcceso titulo="Empezá hoy" bajada="Tres datos y la IA arma tu primera semana." disco="azul">
      <form onSubmit={registrar}>
        <CampoAcceso
          id="name"
          etiqueta="Nombre"
          autoComplete="name"
          placeholder="Cómo querés que te llame"
          required
          maxLength={100}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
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
        <CampoContrasena
          id="password"
          etiqueta="Contraseña"
          autoComplete="new-password"
          placeholder="Mínimo 8 caracteres"
          required
          minLength={8}
          maxLength={128}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {error && <ErrorMessage>{error}</ErrorMessage>}
        {/* Primera capa de información (art. 11 LOPDGDD): acá se pide el correo. */}
        <p className="mt-0 mb-2 rounded-xl border-l-4 border-disco-azul bg-card px-3.5 py-2.5 text-sm leading-snug text-muted-foreground">
          <b className="text-foreground">Responsable:</b> {RESPONSABLE}. Usamos tu correo para crear tu cuenta y mandarte el
          código de verificación. Podés ver, corregir o borrar tus datos.{" "}
          <Link href="/aviso-legal" className="font-medium text-disco-azul underline underline-offset-2">Más información</Link>
        </p>
        <Button type="submit" size="xl" className="mt-2 w-full" disabled={ocupado}>
          {ocupado ? "Creando..." : "Crear cuenta"}
        </Button>
      </form>
      <p className="mt-5 text-center text-muted-foreground">
        ¿Ya tenés cuenta? <Link href="/login" className="font-medium text-foreground">Entrá</Link>
      </p>
      <PieLegal />
    </PantallaAcceso>
  );
}

// El segundo paso: el código que llegó por correo. Al poner el sexto número se confirma solo; recién
// ahí se crea la cuenta y queda la sesión iniciada.
function ConfirmarCodigo({ pendiente }: { pendiente: CodigoPendiente }) {
  const { email, enviado } = pendiente;
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [listo, setListo] = useState(false);

  async function confirmar(elCodigo: string) {
    if (enviando || listo) return;
    if (elCodigo.length < LARGO_CODIGO) return setError("Escribí los 6 números.");
    setError("");
    setEnviando(true);
    try {
      const res = await fetch(`${API}/auth/verify`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code: elCodigo }),
      });
      if (res.ok) {
        setListo(true);
        // Carga completa y no router.replace: recién ahora hay sesión, y Next podría reutilizar una
        // versión de /perfil guardada sin ella (que rebota al login). Ver login/page.tsx.
        // Lo pendiente se borra recién al irse: borrarlo ahora mostraría el formulario un instante.
        window.addEventListener("pagehide", () => borrarPendiente("registro"), { once: true });
        window.location.replace("/perfil");
        return;
      }
      setError(await readError(res));
    } catch {
      setError("No se pudo conectar con el servidor");
    }
    setEnviando(false);
  }

  async function reenviar(): Promise<string | null> {
    try {
      const res = await fetch(`${API}/auth/resend-verification`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (!res.ok) return await readError(res);
    } catch {
      return "No se pudo conectar con el servidor";
    }
    setCodigo("");
    setError("");
    guardarPendiente("registro", email);
    return null;
  }

  return (
    <PantallaAcceso titulo="Revisá tu correo" bajada="Escribí el código que te mandamos." disco="azul">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          confirmar(codigo);
        }}
      >
        <p className="mt-0 mb-4">
          Lo mandamos a <b className="wrap-anywhere">{email}</b>
        </p>
        <CodigoDiscos
          id="codigo"
          valor={codigo}
          alCambiar={(nuevo) => {
            setCodigo(nuevo);
            setError("");
            if (nuevo.length === LARGO_CODIGO && nuevo !== codigo) confirmar(nuevo);
          }}
          error={error}
          listo={listo}
          ocupado={enviando}
        />
        <Button type="submit" size="xl" className="w-full" disabled={enviando}>
          {listo ? "¡Listo!" : enviando ? "Confirmando..." : "Confirmar"}
        </Button>
      </form>
      <ReenviarCodigo enviado={enviado} alReenviar={reenviar} />
      <p className="mt-5 text-center">
        <button type="button" onClick={() => borrarPendiente("registro")} className="font-medium text-foreground">
          Usar otro correo
        </button>
      </p>
    </PantallaAcceso>
  );
}
