import type { Metadata } from "next";
import { QuoteScreen } from "@/components/screens/quote-screen";

export const metadata: Metadata = { title: "Cotizar" };

// Los datos viven en memoria del navegador: sin ellos el servidor solo pinta el marco.
export const instant = false;

export default function Page() {
  return <QuoteScreen />;
}
