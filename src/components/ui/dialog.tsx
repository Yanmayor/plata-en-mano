"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { cx } from "@/lib/format";
import { Button } from "./button";

export function Dialog({ title, onClose, children, wide }: { title: string; onClose(): void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className={cx(
        "m-auto max-h-[calc(100dvh/var(--zoom,1)-2rem)] w-[calc(100%-2rem)] overflow-y-auto rounded-[20px] bg-white p-6 text-ink shadow-float sm:p-8",
        wide ? "max-w-2xl" : "max-w-lg",
      )}
    >
      <div className="mb-6 flex items-start justify-between gap-4">
        <h2 id={id} className="text-2xl tracking-tight">
          {title}
        </h2>
        <button type="button" onClick={onClose} aria-label="Cerrar" className="-m-2 rounded-full p-2 text-body hover:bg-field hover:text-ink">
          <X className="size-5" />
        </button>
      </div>
      {children}
    </dialog>
  );
}

/** Formulario dentro de un diálogo, con su par de botones. */
export function DialogForm({
  submit,
  danger,
  onSubmit,
  onClose,
  children,
}: {
  submit: string;
  danger?: boolean;
  onSubmit(): Promise<unknown>;
  onClose(): void;
  children: ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <form
      noValidate
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        await onSubmit();
        setBusy(false);
      }}
    >
      {children}
      <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button variant="outline" onClick={onClose}>
          Volver
        </Button>
        <Button type="submit" variant={danger ? "danger" : "primary"} disabled={busy}>
          {submit}
        </Button>
      </div>
    </form>
  );
}
