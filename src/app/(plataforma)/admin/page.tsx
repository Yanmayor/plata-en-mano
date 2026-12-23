import type { Metadata } from "next";
import { DashboardScreen } from "@/components/screens/dashboard-screen";

export const metadata: Metadata = { title: "Indicadores" };

// Los datos viven en memoria del navegador: sin ellos el servidor solo pinta el marco.
export const instant = false;

export default function Page() {
  return <DashboardScreen />;
}
