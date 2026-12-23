import type { Metadata } from "next";
import { ClientOperationsScreen } from "@/components/screens/client-operations-screen";

export const metadata: Metadata = { title: "Mis solicitudes" };

// Los datos viven en memoria del navegador: sin ellos el servidor solo pinta el marco.
export const instant = false;

export default function Page() {
  return <ClientOperationsScreen />;
}
