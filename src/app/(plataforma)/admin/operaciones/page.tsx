import type { Metadata } from "next";
import { AdminOperationsScreen } from "@/components/screens/admin-operations-screen";

export const metadata: Metadata = { title: "Operaciones" };

// Los datos viven en memoria del navegador: sin ellos el servidor solo pinta el marco.
export const instant = false;

export default function Page() {
  return <AdminOperationsScreen />;
}
