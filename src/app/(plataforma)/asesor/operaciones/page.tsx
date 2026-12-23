import type { Metadata } from "next";
import { AdvisorOperationsScreen } from "@/components/screens/advisor-screens";

export const metadata: Metadata = { title: "Mis operaciones" };

// Los datos viven en memoria del navegador: sin ellos el servidor solo pinta el marco.
export const instant = false;

export default function Page() {
  return <AdvisorOperationsScreen />;
}
