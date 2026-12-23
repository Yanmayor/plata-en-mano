"use client";

import { FileCheck2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FileButton } from "@/components/operation/file-button";
import { FundingSplit } from "@/components/operation/funding";
import { EMPTY_VEHICLE, toVehicle, VehicleFields } from "@/components/operation/vehicle-fields";
import { usePlatform } from "@/components/platform-provider";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, Empty, Facts, PageHeader } from "@/components/ui/display";
import { Field, Input, Select } from "@/components/ui/form";
import { useFreshForm } from "@/components/use-fresh-form";
import { quote } from "@/lib/domain/credit";
import { CLIENT_DOCUMENTS, DOCUMENTS } from "@/lib/domain/pipeline";
import type { DocumentKind } from "@/lib/domain/types";
import { cuit as formatCuit, fileSize, money } from "@/lib/format";

export function RequestScreen() {
  const { me } = usePlatform();
  const { version, onSent } = useFreshForm();
  return <RequestForm key={`${me.id}-${version}`} onSent={onSent} />;
}

function RequestForm({ onSent }: { onSent(): void }) {
  const { data, me, api, run, draft, setDraft } = usePlatform();
  const router = useRouter();
  const [vehicle, setVehicle] = useState(EMPTY_VEHICLE);
  const [dealerId, setDealerId] = useState("");
  const [client, setClient] = useState({ name: me.name, cuit: me.cuit ? formatCuit(me.cuit) : "", email: me.email, phone: me.phone });
  const [files, setFiles] = useState<Partial<Record<DocumentKind, File>>>({});
  const [busy, setBusy] = useState(false);
  const result = quote(draft, data.settings);
  const buying = draft.type === "compra";

  if (!busy && (result.status === "incompleta" || result.status === "excede")) {
    return (
      <Empty title="Primero cotizá tu crédito" action={<ButtonLink href="/cliente">Ir al cotizador</ButtonLink>}>
        Elegí el monto, el valor del auto y el plazo. Después completás tus datos acá.
      </Empty>
    );
  }

  async function submit() {
    setBusy(true);
    const created = await run(
      () => api.createOperation(me.id, { ...draft, vehicle: toVehicle(vehicle), dealerId: dealerId || null, client, files }),
      "Solicitud enviada. Un asesor la va a revisar.",
    );
    if (!created.ok) return setBusy(false);
    onSent();
    router.push(`/operaciones/${created.value.id}`);
    setDraft({ ...draft, amount: null, vehicleValue: null });
  }

  return (
    <>
      <PageHeader title="Solicitá tu crédito">Completá los datos del auto y los tuyos. Un asesor evalúa la solicitud y te contacta.</PageHeader>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
        className="grid items-start gap-6 lg:grid-cols-[1fr_380px]"
      >
        <div className="space-y-6">
          <Card title={buying ? "El auto que vas a comprar" : "Tu auto"}>
            <VehicleFields value={vehicle} onValue={setVehicle} plateRequired={!buying} />
            {buying && (
              <Field label="¿Quién lo vende?" className="mt-5">
                <Select value={dealerId} onChange={(e) => setDealerId(e.target.value)}>
                  <option value="">Un particular u otra concesionaria</option>
                  {data.dealers.filter((d) => d.active).map((d) => (
                    <option key={d.id} value={d.id}>{d.name}, {d.city}</option>
                  ))}
                </Select>
              </Field>
            )}
          </Card>
          <Card title="Tus datos">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label={draft.clientType === "empresa" ? "Razón social" : "Nombre completo"}>
                <Input autoComplete="name" value={client.name} onChange={(e) => setClient({ ...client, name: e.target.value })} />
              </Field>
              <Field label="CUIT o CUIL">
                <Input inputMode="numeric" value={client.cuit} onChange={(e) => setClient({ ...client, cuit: e.target.value })} placeholder="20-12345678-9" />
              </Field>
              <Field label="Email">
                <Input type="email" autoComplete="email" value={client.email} onChange={(e) => setClient({ ...client, email: e.target.value })} />
              </Field>
              <Field label="Celular">
                <Input type="tel" autoComplete="tel" value={client.phone} onChange={(e) => setClient({ ...client, phone: e.target.value })} />
              </Field>
            </div>
          </Card>
          <Card title="Tu documentación">
            <p className="mb-4 text-body">Si la tenés a mano, subila ahora y la evaluación es más rápida. También podés cargarla después. PDF, JPG o PNG de hasta 10 MB.</p>
            <ul className="divide-y divide-line">
              {CLIENT_DOCUMENTS.map((kind) => {
                const file = files[kind];
                return (
                  <li key={kind} className="flex flex-wrap items-center justify-between gap-3 py-4 last:pb-0">
                    <div className="min-w-0">
                      <p className="font-medium">{DOCUMENTS[kind].label}</p>
                      <p className="text-sm wrap-anywhere text-body">{file ? `${file.name} · ${fileSize(file.size)}` : DOCUMENTS[kind].hint}</p>
                    </div>
                    {file ? (
                      <span className="flex items-center gap-1 text-sm font-medium text-ok">
                        <FileCheck2 className="size-4.5" aria-hidden /> Listo
                        <button type="button" aria-label={`Quitar ${DOCUMENTS[kind].label}`} className="ml-1 rounded-full p-2 text-body hover:bg-field hover:text-ink" onClick={() => setFiles({ ...files, [kind]: undefined })}>
                          <X className="size-4" />
                        </button>
                      </span>
                    ) : (
                      <FileButton label="Elegir archivo" describedAs={DOCUMENTS[kind].label} onFile={(f) => setFiles({ ...files, [kind]: f })} />
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>
        </div>
        <Card title="Tu cotización" action={<ButtonLink href="/cliente" variant="ghost" size="sm">Cambiar</ButtonLink>} className="lg:sticky lg:top-24">
          <p className="mb-5 text-4xl font-medium tracking-[-0.04em]">
            {money(result.installment, draft.currency)} <span className="text-base font-normal tracking-normal text-body">por mes</span>
          </p>
          <Facts
            items={[
              ["Préstamo", money(draft.amount ?? 0, draft.currency)],
              ["Cuotas", `${draft.term} fijas`],
              ["Total a devolver", money(result.total, draft.currency)],
            ]}
          />
          {buying && draft.vehicleValue && draft.amount && (
            <div className="mt-6">
              <FundingSplit payer="Tu anticipo" value={draft.vehicleValue} amount={draft.amount} currency={draft.currency} />
            </div>
          )}
          <Button type="submit" size="lg" className="mt-7 w-full" disabled={busy}>
            Solicitar aprobación
          </Button>
        </Card>
      </form>
    </>
  );
}
