import { useId } from "react";
import { STAGES, STATUS } from "@/lib/domain/pipeline";
import type { OperationStatus } from "@/lib/domain/types";
import { cx } from "@/lib/format";

function Car({ lights }: { lights: boolean }) {
  const id = useId();
  return (
    <svg viewBox="0 0 150 44" className="h-9 w-auto overflow-visible" aria-hidden>
      <defs>
        <linearGradient id={`${id}-body`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5b9bff" />
          <stop offset="0.45" stopColor="#0060f5" />
          <stop offset="1" stopColor="#003a99" />
        </linearGradient>
        <linearGradient id={`${id}-beam`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffe9b8" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ffe9b8" stopOpacity="0" />
        </linearGradient>
      </defs>
      {lights && <path d="M117 25 L196 16 V43 H128 Z" fill={`url(#${id}-beam)`} />}
      <ellipse cx="60" cy="41" rx="60" ry="2.5" fill="#000" opacity="0.6" />
      <path
        d="M3 28 C2 21 6 17 15 15.5 C24 8 37 2.5 56 2.5 C72 2.5 82 7 92 14.5 C104 16 115 18.5 118.5 24 C120.5 27.5 120 33 117.5 35.5 L8 35.5 C4.500 35 3.300 32 3 28 Z"
        fill={`url(#${id}-body)`}
      />
      <path d="M23 15.500 C31 9.500 41 6 53 5.700 L54 15 Z M57.500 5.700 C70 6 77 9 85 15 L58.500 15 Z" fill="#0b1433" />
      <path d="M8 20.500 C40 18 85 18 113 22.500" stroke="#a9ccff" strokeWidth="0.800" fill="none" opacity="0.7" />
      <path d="M112 22 L118 24.500 L115.500 26 L110 24.500 Z" fill="#fff4d6" />
      <path d="M3.500 23 L8 21.500 L8 25 L3.300 26 Z" fill="#ff5a4f" />
      {[27, 94].map((x) => (
        <g key={x}>
          <circle cx={x} cy="34" r="9" fill="#05070d" />
          <circle cx={x} cy="34" r="5.600" fill="none" stroke="#c4ccd9" strokeWidth="1.500" />
          <circle cx={x} cy="34" r="1.500" fill="#c4ccd9" />
        </g>
      ))}
    </svg>
  );
}

/** El avance de la operación, contado como un viaje: el auto está en la etapa actual. */
export function Road({ status, cancelled, review }: { status: OperationStatus; cancelled?: boolean; /** Otro nombre para la primera etapa. */ review?: string }) {
  const label = (stage: OperationStatus) => (stage === "en_revision" && review) || STATUS[stage].label;
  const rejected = status === "rechazada";
  const closed = cancelled ? "cancelada" : "rechazada";
  const index = rejected ? 0 : STAGES.indexOf(status);
  const at = (i: number) => `${(i / (STAGES.length - 1)) * 100}%`;
  return (
    <div>
      <p className="sr-only">
        {rejected ? `Solicitud ${closed}.` : `Etapa ${index + 1} de ${STAGES.length}: ${label(status)}.`}
      </p>
      <div aria-hidden className="mx-12 sm:mx-20">
        <div className="relative h-24">
          <div className="absolute inset-x-[-4rem] top-11 h-7 bg-[#141829] sm:inset-x-[-6rem]" />
          <div className="absolute inset-x-[-4rem] top-11 h-px bg-white/20 sm:inset-x-[-6rem]" />
          <div
            className="absolute inset-x-[-4rem] top-[57px] h-0.5 opacity-40 sm:inset-x-[-6rem]"
            style={{ background: "repeating-linear-gradient(90deg,#fff 0 18px,transparent 18px 36px)" }}
          />
          {!rejected && <div className="road-done absolute top-[57px] left-0 h-0.5 bg-[#4a90ff]" style={{ width: at(index) }} />}
          <div className="road-car absolute top-6 z-10 -translate-x-1/2" style={{ left: at(index) }}>
            <Car lights={!rejected} />
          </div>
          {STAGES.map((stage, i) => (
            <div key={stage} className="absolute top-[78px] -translate-x-1/2" style={{ left: at(i) }}>
              <span
                className={cx(
                  "block size-2.5 rounded-full",
                  rejected && i === 0 ? "bg-[#ff6b61]" : i < index ? "bg-[#4a90ff]" : i === index && !rejected ? "bg-white ring-4 ring-white/20" : "bg-white/25",
                )}
              />
            </div>
          ))}
        </div>
        <ol className="relative hidden h-10 md:block">
          {STAGES.map((stage, i) => (
            <li
              key={stage}
              className={cx(
                "absolute w-28 -translate-x-1/2 text-center text-[13px] leading-tight",
                i === index ? "font-medium text-white" : "text-white/65",
              )}
              style={{ left: at(i) }}
            >
              {rejected && i === 0 ? (cancelled ? "Cancelada" : "Rechazada") : label(stage)}
            </li>
          ))}
        </ol>
        <p className="text-center text-sm text-white/80 md:hidden">
          {rejected ? `Solicitud ${closed}` : `Etapa ${index + 1} de ${STAGES.length}`}
        </p>
      </div>
    </div>
  );
}
