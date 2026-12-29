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

export function Card({ title, action, children, className }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx("rounded-card border border-line bg-white p-5 shadow-card sm:p-7", className)}>
      {title && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl tracking-tight">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function PageHeader({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-5 sm:mb-10">
      <div>
        <h1 className="text-4xl leading-[1.05] tracking-[-0.04em] sm:text-5xl">{title}</h1>
        {children && <p className="mt-3 max-w-[60ch] text-body sm:text-lg">{children}</p>}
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
