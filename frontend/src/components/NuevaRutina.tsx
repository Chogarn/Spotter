"use client";

import Link from "next/link";
import { useState } from "react";

import { GenerarRutina } from "@/components/GenerarRutina";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

// Navegación completa, como al generar (en producción el router a veces no la abría).
export function abrirRutinaManual() {
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a propósito, ver arriba
  window.location.assign("/rutina/armar");
}

// "Rutina con IA" (decisión 50): abre directo el asistente para que la IA arme una rutina nueva
// (objetivo, nivel y días). Con una semana activa no se puede generar: en vez del asistente avisa
// que primero hay que cerrarla desde Entrenar. `children` dibuja el disparador (un botón, una
// tarjeta) y recibe la función que abre el asistente o el aviso. Con `manual` abre la planilla de la
// rutina manual (decisión 164) en lugar del asistente.
export function NuevaRutina({
  hayActiva,
  manual = false,
  children,
}: {
  hayActiva: boolean;
  manual?: boolean;
  children: (abrir: () => void) => React.ReactNode;
}) {
  const [avisando, setAvisando] = useState(false);
  if (!hayActiva && manual) return <>{children(abrirRutinaManual)}</>;
  if (!hayActiva) {
    return <GenerarRutina etiqueta="Rutina con IA" soloNueva disparador={children} />;
  }
  return (
    <>
      {children(() => setAvisando(true))}
      <AlertDialog open={avisando} onOpenChange={setAvisando}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Tenés una semana en curso</AlertDialogTitle>
            <AlertDialogDescription>
              Para empezar una rutina nueva, primero cerrá la semana en curso desde Entrenar.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <Button nativeButton={false} render={<Link href="/entrenar" />}>
              Ir a Entrenar
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
