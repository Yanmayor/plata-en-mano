import type { Metadata } from "next";
import { RequestScreen } from "@/components/screens/request-screen";

export const metadata: Metadata = { title: "Solicitar crédito" };

// Los datos viven en memoria del navegador: sin ellos el servidor solo pinta el marco.
export const instant = false;

export default function Page() {
  return <RequestScreen />;
}
