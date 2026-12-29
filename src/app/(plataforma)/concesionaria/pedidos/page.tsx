import type { Metadata } from "next";
import { DealerRequestsScreen } from "@/components/screens/dealer-requests-screen";

export const metadata: Metadata = { title: "Mis pedidos" };

// Los datos viven en memoria del navegador: sin ellos el servidor solo pinta el marco.
export const instant = false;

export default function Page() {
  return <DealerRequestsScreen />;
}
