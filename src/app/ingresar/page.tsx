import type { Metadata } from "next";
import { Logo } from "@/components/brand/logo";
import { AccessForm } from "./access-form";

export const metadata: Metadata = { title: "Ingresar" };

export default function AccessPage() {
  return (
    <main className="mx-auto flex min-h-[80vh] max-w-[420px] flex-col justify-center px-4 py-10">
      <Logo className="mb-8 h-11 w-auto self-center" />
      <section className="rounded-card border border-line bg-white p-6 shadow-card sm:p-8">
        <h1 className="text-2xl">Ingresá a la plataforma</h1>
        <p className="mt-2 text-[15px] text-body">Escribí la contraseña para continuar.</p>
        <AccessForm />
      </section>
    </main>
  );
}
