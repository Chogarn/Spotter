import { redirect } from "next/navigation";

// Los correos ya no traen enlaces sino un código (decisión 168). Quien toque un enlace viejo llega a la
// pantalla donde se pide el código nuevo.
export default function ConfirmarCorreoPage() {
  redirect("/perfil");
}
