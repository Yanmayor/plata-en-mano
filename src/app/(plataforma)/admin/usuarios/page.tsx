import type { Metadata } from "next";
import { UsersScreen } from "@/components/screens/users-screen";

export const metadata: Metadata = { title: "Usuarios" };

// Los datos viven en memoria del navegador: sin ellos el servidor solo pinta el marco.
export const instant = false;

export default function Page() {
  return <UsersScreen />;
}
