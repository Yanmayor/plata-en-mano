"use client";

import { MessageCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { FundingSplit } from "@/components/operation/funding";
import { QuoteFields } from "@/components/operation/quote-fields";
import { usePlatform } from "@/components/platform-provider";
import { Button, ButtonAnchor } from "@/components/ui/button";
import { quote } from "@/lib/domain/credit";
import type { OperationType } from "@/lib/domain/types";
import { cx, money, percent, ratePercent, whatsapp } from "@/lib/format";

const TABS: { value: OperationType; label: string }[] = [
  { value: "compra", label: "Comprá tu auto" },
  { value: "garantia", label: "Tu auto como garantía" },
];

export function QuoteScreen() {
  const { data, draft, setDraft } = usePlatform();
  const { settings } = data;
  const router = useRouter();
  const result = quote(draft, settings);
  const buying = draft.type === "compra";
  const ready = result.status === "automatica" || result.status === "evaluacion";
  const contact = whatsapp(settings.companyPhone, "Hola, estoy cotizando un crédito prendario.");

  return (
    <div className="grid gap-x-16 gap-y-8 lg:grid-cols-[1fr_minmax(0,520px)] lg:grid-rows-[auto_1fr]">
      <header className="lg:pt-10">
        <h1 className="text-[2.75rem] leading-none tracking-[-0.05em] sm:text-6xl lg:text-5xl xl:text-6xl">
          Cotizá tu crédito
          <br />
          en 30 segundos.
        </h1>
        <p className="mt-5 max-w-[42ch] text-lg text-body">
          Ingresás el valor del auto y el monto que necesitás financiar. En segundos ves la cuota y un asesor te contacta para avanzar.
        </p>
      </header>

      <section aria-label="Cotizador" className="rounded-card border border-line bg-white shadow-float lg:row-span-2">
        <div role="tablist" aria-label="Tipo de crédito" className="flex border-b border-line px-3 sm:px-6">
          {TABS.map((tab) => {
            const active = tab.value === draft.type;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls="cotizador"
                onClick={() => setDraft({ ...draft, type: tab.value })}
                className={cx(
                  "-mb-px flex-1 border-b-2 px-2 py-5 text-[15px] font-medium transition-colors",
                  active ? "border-brand text-brand" : "border-transparent text-body hover:text-ink",
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
        <div id="cotizador" role="tabpanel" className="p-5 sm:p-8">
          <p className="mb-6 text-body">
            {buying ? `Financiamos hasta el ${percent(settings.autoLtv)} del valor del vehículo.` : "Usá tu vehículo como garantía y recibí el dinero."}
          </p>
          <QuoteFields value={draft} onValue={setDraft} />
        </div>
      </section>

      <div aria-live="polite">
        {ready ? (
          <section aria-label="Resultado estimado" className="rounded-[20px] bg-night p-6 text-white sm:p-8">
            <p className="text-white/70">Tu cuota estimada</p>
            <p className="mt-1 text-5xl font-medium tracking-[-0.04em] sm:text-6xl">{money(result.installment, draft.currency)}</p>
            <p className="mt-3 text-white/70">
              {draft.term} cuotas fijas. Devolvés {money(result.total, draft.currency)} en total, con una tasa del {ratePercent(result.monthlyRate)} mensual.
            </p>
            {buying ? (
              <div className="mt-7">
                <FundingSplit dark payer="Tu anticipo" value={draft.vehicleValue!} amount={draft.amount!} currency={draft.currency} />
              </div>
            ) : (
              <p className="mt-5 text-lg">
                Recibís <strong className="font-medium">{money(draft.amount!, draft.currency)}</strong> y seguís usando tu auto.
              </p>
            )}
            {result.status === "evaluacion" && (
              <p className="mt-6 rounded-control bg-white/10 px-4 py-3 text-sm">
                Superás el {percent(settings.autoLtv)} del valor del vehículo. Un asesor puede revisar tu caso y encontrar la mejor opción.
              </p>
            )}
            <div className="mt-7 flex flex-wrap gap-3">
              <Button onClick={() => router.push("/cliente/solicitar")}>Solicitar aprobación</Button>
              <ButtonAnchor variant="night" href={contact}>
                <MessageCircle aria-hidden />
                Hablar por WhatsApp
              </ButtonAnchor>
            </div>
          </section>
        ) : result.status === "excede" ? (
          <section className="rounded-[20px] bg-bad-soft p-6 sm:p-8">
            <h2 className="text-xl tracking-tight">Ese monto supera lo que podemos financiar</h2>
            <p className="mt-2 mb-5 text-body">
              El máximo para este auto es {money(result.maxAmount, draft.currency)}, el {percent(settings.maxLtv)} de su valor.
            </p>
            <Button size="sm" onClick={() => setDraft({ ...draft, amount: result.maxAmount })}>
              Usar el máximo
            </Button>
          </section>
        ) : (
          <ol className="divide-y divide-line border-y border-line">
            {(buying
              ? ["Elegís el auto, en cualquier concesionaria o de un particular.", "Cotizás con nosotros y ves la cuota al instante.", "Aprobamos el crédito y le enviamos el dinero al vendedor."]
              : ["Cotizás con el valor de tu auto y ves la cuota al instante.", "Inscribimos la prenda sobre tu auto, que sigue siendo tuyo.", "Recibís el dinero sin vender ni entregar el auto."]
            ).map((step, i) => (
              <li key={step} className="flex gap-6 py-5">
                <span className="font-mono text-sm leading-6 text-brand" aria-hidden>
                  0{i + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
