import type { Metadata } from "next";
import { SettingsScreen } from "@/components/screens/settings-screen";

export const metadata: Metadata = { title: "Parámetros" };

// Los datos viven en memoria del navegador: sin ellos el servidor solo pinta el marco.
export const instant = false;

export default function Page() {
  return <SettingsScreen />;
}
