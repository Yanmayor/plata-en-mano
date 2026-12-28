import type { Metadata } from "next";
import { DealerPledgesScreen } from "@/components/screens/dealer-pledges-screen";

export const metadata: Metadata = { title: "Prendas" };

// Igual que las demás pantallas de la plataforma: depende de la sesión.
export const instant = false;

export default function Page() {
  return <DealerPledgesScreen />;
}
