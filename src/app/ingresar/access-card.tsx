"use client";

import Link from "next/link";
import { useActionState, type ReactNode } from "react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { ROLES, ROLE_LIST } from "@/lib/roles";
import { TEST_ACCESS } from "@/lib/test-access";
import { signIn, signInAs, signUp } from "./actions";

export function AccessCard({ mode, notice }: { mode: "ingresar" | "registro"; notice?: ReactNode }) {
  const signingUp = mode === "registro";
  const [state, action, pending] = useActionState(signingUp ? signUp : signIn, {});
  const invalid = { "aria-invalid": !!state.error, "aria-describedby": state.error ? "error-acceso" : undefined };

  return (
    <main className="mx-auto flex min-h-[85vh] max-w-[440px] flex-col justify-center px-4 py-10">
      <Logo className="mb-8 h-11 w-auto self-center" />
      {TEST_ACCESS && <TestAccess />}
      <section className="rounded-card border border-line bg-white p-6 shadow-card sm:p-8">
        {state.sent ? (
          <div role="status">
            <h1 className="text-2xl">Revisá tu mail</h1>
            <p className="mt-2 text-body">
              Si <strong className="font-medium wrap-anywhere text-ink">{state.email}</strong> todavía no tenía cuenta, te mandamos un enlace para confirmarla. Tocalo y ya podés ingresar.
            </p>
          </div>
        ) : (
          <>
            <h1 className="text-2xl">{signingUp ? "Creá tu cuenta" : "Ingresá a la plataforma"}</h1>
            {notice}
            <form action={action} className="mt-6 space-y-5">
              {signingUp && (
                <Field label="Nombre completo"><Input name="name" autoComplete="name" required defaultValue={state.name} /></Field>
              )}
              <Field label="Email"><Input name="email" type="email" autoComplete="email" required defaultValue={state.email} {...invalid} /></Field>
              <Field label="Contraseña" hint={signingUp ? "Al menos 8 caracteres." : undefined}>
                <Input name="password" type="password" autoComplete={signingUp ? "new-password" : "current-password"} required {...invalid} />
              </Field>
              {state.error && <p id="error-acceso" role="alert" className="text-sm text-bad">{state.error}</p>}
              <Button type="submit" disabled={pending} className="w-full">
                {pending ? "Un momento…" : signingUp ? "Crear cuenta" : "Ingresar"}
              </Button>
            </form>
          </>
        )}
      </section>
      <p className="mt-6 text-center text-[15px] text-body">
        {signingUp ? "¿Ya tenés cuenta?" : "¿Es tu primera vez?"}{" "}
        <Link href={signingUp ? "/ingresar" : "/registro"} className="font-medium text-brand hover:underline">
          {signingUp ? "Ingresá" : "Creá tu cuenta"}
        </Link>
      </p>
    </main>
  );
}

/** Un botón por rol, solo mientras se desarrolla. */
function TestAccess() {
  const [state, action, pending] = useActionState(signInAs, {});
  return (
    <section className="mb-4 rounded-card border border-line bg-white p-6 shadow-card sm:p-8">
      <h2 className="text-lg">Entrar sin contraseña</h2>
      <p className="mt-1 text-[15px] text-body">Solo en esta computadora, con los usuarios de ejemplo.</p>
      <form action={action} className="mt-4 grid gap-2 min-[400px]:grid-cols-2">
        {ROLE_LIST.map((role) => (
          <Button key={role} type="submit" name="role" value={role} variant="outline" disabled={pending} className="px-3">
            {ROLES[role].label}
          </Button>
        ))}
      </form>
      {state.error && <p role="alert" className="mt-3 text-sm text-bad">{state.error}</p>}
    </section>
  );
}
