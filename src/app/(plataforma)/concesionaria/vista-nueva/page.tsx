import type { Metadata } from "next";
import { DealerPortalScreen } from "@/components/screens/dealer-portal-screen";

export const metadata: Metadata = { title: "Vista nueva" };

// Igual que las demás pantallas de la plataforma: depende de la sesión.
export const instant = false;

export default function Page() {
  return <DealerPortalScreen />;
}
