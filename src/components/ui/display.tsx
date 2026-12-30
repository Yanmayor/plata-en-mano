import type { ReactNode } from "react";
import { reviewLabel, statusLabel } from "@/lib/domain/dealer-request";
import type { Tone } from "@/lib/domain/pipeline";
import type { Operation } from "@/lib/domain/types";
import { cx } from "@/lib/format";

const TONES: Record<Tone | "idle", string> = {
  ok: "bg-ok-soft text-ok [--dot:var(--color-ok-mark)]",
  warn: "bg-warn-soft text-warn [--dot:var(--color-warn-mark)]",
  bad: "bg-bad-soft text-bad [--dot:var(--color-bad-mark)]",
  idle: "bg-field text-body [--dot:#9aa3b0]",
};

export function Badge({ tone, children }: { tone: Tone | "idle"; children: ReactNode }) {
  return (
    <span className={cx("inline-flex h-7 items-center gap-2 rounded-full px-3 text-[13px] font-medium whitespace-nowrap", TONES[tone])}>
      <span className="size-1.5 rounded-full bg-(--dot)" aria-hidden />
      {children}
    </span>
  );
}

export function StatusBadge({ op, dealer }: { op: Operation; dealer?: boolean }) {
  const { label, tone } = (dealer && reviewLabel(op)) || statusLabel(op);
  return <Badge tone={tone}>{label}</Badge>;
}

/** `compact`: menos aire, para formularios que tienen que entrar en una pantalla. */
export function Card({ title, action, children, className, compact }: { title?: string; action?: ReactNode; children: ReactNode; className?: string; compact?: boolean }) {
  return (
    <section className={cx("rounded-card border border-line bg-white shadow-card", compact ? "p-4 sm:p-5" : "p-5 sm:p-7", className)}>
      {title && (
        <div className={cx("flex flex-wrap items-center justify-between gap-3", compact ? "mb-3" : "mb-5")}>
          <h2 className="text-xl tracking-tight">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function PageHeader({ title, children, action, compact }: { title: string; children?: ReactNode; action?: ReactNode; compact?: boolean }) {
  return (
    <header className={cx("flex flex-wrap items-end justify-between gap-x-8 gap-y-5", compact ? "mb-5 sm:-mt-5" : "mb-8 sm:mb-10")}>
      <div>
        <h1 className={cx("leading-[1.05] tracking-[-0.04em]", compact ? "text-3xl sm:text-4xl" : "text-4xl sm:text-5xl")}>{title}</h1>
        {children && <p className={cx("max-w-[60ch] text-body", compact ? "mt-1.5" : "mt-3 sm:text-lg")}>{children}</p>}
      </div>
      {action}
    </header>
  );
}

export function Empty({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-card border border-dashed border-ink/15 px-6 py-14 text-center">
      <h2 className="text-xl tracking-tight">{title}</h2>
      <p className="mx-auto mt-2 mb-6 max-w-[48ch] text-body">{children}</p>
      {action}
    </div>
  );
}

export function Facts({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="divide-y divide-line">
      {items.map(([term, value]) => (
        <div key={term} className="flex justify-between gap-6 py-2.5 text-[15px] first:pt-0 last:pb-0">
          <dt className="text-body">{term}</dt>
          <dd className="text-right font-medium wrap-anywhere">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
