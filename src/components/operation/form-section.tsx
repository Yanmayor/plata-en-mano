import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/display";

/**
 * Una sección del formulario. Completa y sin nadie trabajando en ella, queda en una línea.
 * `data-section` le dice al formulario en cuál se está: cerrada no lo lleva, así un clic no la abre solo.
 */
export function FormSection({ name, title, summary, note, done, open, onEdit, onDone, children }: {
  name: string;
  title: string;
  summary: string;
  /** Algo pendiente que hay que seguir viendo con la sección cerrada. */
  note?: string | false;
  done: boolean;
  open: boolean;
  onEdit(from: HTMLElement): void;
  onDone(from: HTMLElement): void;
  children: ReactNode;
}) {
  if (done && !open) {
    return (
      <section aria-label={title} className="flex items-center gap-3 rounded-card border border-line bg-white px-4 py-3 shadow-card sm:px-5">
        <Check className="size-5 shrink-0 text-ok" aria-label="Completo" />
        <p className="min-w-0 flex-1 wrap-anywhere">
          <span className="text-body">{title}:</span> <strong className="font-medium">{summary}</strong>
          {note && <span className="block text-[13px] text-warn">{note}</span>}
        </p>
        <button type="button" aria-label={`Editar ${title.toLowerCase()}`} className="shrink-0 text-sm font-medium text-brand hover:underline" onClick={(e) => onEdit(e.currentTarget)}>
          editar
        </button>
      </section>
    );
  }
  return (
    <div data-section={name}>
      <Card
        compact
        title={title}
        action={done && <button type="button" className="text-sm font-medium text-brand hover:underline" onClick={(e) => onDone(e.currentTarget)}>Listo</button>}
      >
        {children}
      </Card>
    </div>
  );
}
