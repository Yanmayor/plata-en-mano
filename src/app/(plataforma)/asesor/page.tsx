import type { Metadata } from "next";
import { AdvisorQueueScreen } from "@/components/screens/advisor-screens";

export const metadata: Metadata = { title: "Cola de solicitudes" };

// Los datos viven en memoria del navegador: sin ellos el servidor solo pinta el marco.
export const instant = false;

export default function Page() {
  return <AdvisorQueueScreen />;
}
