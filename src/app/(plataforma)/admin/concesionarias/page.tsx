import type { Metadata } from "next";
import { DealersScreen } from "@/components/screens/dealers-screen";

export const metadata: Metadata = { title: "Concesionarias" };

// Los datos viven en memoria del navegador: sin ellos el servidor solo pinta el marco.
export const instant = false;

export default function Page() {
  return <DealersScreen />;
}
