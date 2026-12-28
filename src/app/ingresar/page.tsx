import type { Metadata } from "next";
import { Suspense } from "react";
import { AccessCard } from "./access-card";

export const metadata: Metadata = { title: "Ingresar" };

const NOTICES: Record<string, string> = {
  confirmado: "Tu email ya está confirmado. Ingresá con tu contraseña.",
  vencido: "El enlace venció o ya se usó. Si no podés ingresar, creá la cuenta de nuevo para recibir otro.",
};

export default function SignInPage({ searchParams }: PageProps<"/ingresar">) {
  return (
    <AccessCard
      mode="ingresar"
      notice={
        <Suspense>
          <Notice params={searchParams} />
        </Suspense>
      }
    />
  );
}

async function Notice({ params }: { params: PageProps<"/ingresar">["searchParams"] }) {
  const { aviso } = await params;
  const text = typeof aviso === "string" && Object.hasOwn(NOTICES, aviso) && NOTICES[aviso];
  return text && <p role="status" className="mt-2 text-body">{text}</p>;
}
