import type { Metadata } from "next";
import { OperationScreen } from "@/components/screens/operation-screen";

export const metadata: Metadata = { title: "Operación" };

// Los datos viven en memoria del navegador: sin ellos el servidor solo pinta el marco.
export const instant = false;

export default function Page() {
  return <OperationScreen />;
}
