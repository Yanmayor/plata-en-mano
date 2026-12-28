"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { enter } from "./actions";

export function AccessForm() {
  const [error, action, pending] = useActionState(enter, null);
  return (
    <form action={action} className="mt-6">
      <Field label="Contraseña">
        <Input
          name="password"
          type="password"
          autoComplete="current-password"
          autoFocus
          required
          aria-invalid={!!error}
          aria-describedby={error ? "error-acceso" : undefined}
        />
      </Field>
      {error && <p id="error-acceso" role="alert" className="mt-2 text-sm text-bad">{error}</p>}
      <Button type="submit" disabled={pending} className="mt-5 w-full">
        {pending ? "Ingresando…" : "Ingresar"}
      </Button>
    </form>
  );
}
