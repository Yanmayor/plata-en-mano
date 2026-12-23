import type { Metadata } from "next";
import { DealerPayoutsScreen } from "@/components/screens/dealer-screens";

export const metadata: Metadata = { title: "Cobros" };

// Los datos viven en memoria del navegador: sin ellos el servidor solo pinta el marco.
export const instant = false;

export default function Page() {
  return <DealerPayoutsScreen />;
}
