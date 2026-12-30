import { redirect } from "next/navigation";

// Solo redirige: no hay nada para mostrar de antemano.
export const instant = false;

/** "Mis pedidos" ahora es parte de Operaciones. Queda por los enlaces ya compartidos. */
export default function Page() {
  redirect("/concesionaria");
}
