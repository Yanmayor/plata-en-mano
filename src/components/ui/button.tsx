import Link from "next/link";
import type { ComponentProps } from "react";
import { cx } from "@/lib/format";

const BASE =
  "inline-flex items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap transition-colors disabled:opacity-45 [&_svg]:size-4.5 [&_svg]:shrink-0";
const SIZES = { sm: "h-9 px-4 text-sm", md: "h-11 px-6 text-[15px]", lg: "h-13 px-8 text-base" };
const VARIANTS = {
  primary: "bg-action text-white hover:bg-action-deep",
  outline: "border border-ink/20 bg-white text-ink hover:border-ink/50",
  ghost: "text-body hover:bg-field hover:text-ink",
  danger: "bg-bad text-white hover:bg-bad/90",
  night: "border border-white/35 text-white hover:border-white hover:bg-white/10",
};

interface Look {
  variant?: keyof typeof VARIANTS;
  size?: keyof typeof SIZES;
}

export function buttonClass({ variant = "primary", size = "md" }: Look, className?: string) {
  return cx(BASE, SIZES[size], VARIANTS[variant], className);
}

export function Button({ variant, size, className, type = "button", ...props }: ComponentProps<"button"> & Look) {
  return <button type={type} className={buttonClass({ variant, size }, className)} {...props} />;
}

export function ButtonLink({ variant, size, className, ...props }: ComponentProps<typeof Link> & Look) {
  return <Link className={buttonClass({ variant, size }, className)} {...props} />;
}

/** Enlace a WhatsApp o mail: sale de la plataforma. */
export function ButtonAnchor({ variant, size, className, ...props }: ComponentProps<"a"> & Look) {
  return <a target="_blank" rel="noreferrer" className={buttonClass({ variant, size }, className)} {...props} />;
}
