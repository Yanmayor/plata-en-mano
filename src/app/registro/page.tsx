import type { Metadata } from "next";
import { AccessCard } from "../ingresar/access-card";

export const metadata: Metadata = { title: "Crear cuenta" };

export default function SignUpPage() {
  return <AccessCard mode="registro" />;
}
