import type { Metadata } from "next";
import { DealerAccountScreen } from "@/components/screens/dealer-account-screen";

export const metadata: Metadata = { title: "Cuenta de la concesionaria" };

// Igual que las demás pantallas de la plataforma: depende de la sesión.
export const instant = false;

export default function Page() {
  return <DealerAccountScreen />;
}
