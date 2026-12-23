"use client";

import { useState } from "react";
import { usePlatform } from "@/components/platform-provider";
import { Button } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/display";
import { Dialog, DialogForm } from "@/components/ui/dialog";
import { Field, Textarea } from "@/components/ui/form";
import { DOCUMENT_STATUS, DOCUMENTS } from "@/lib/domain/pipeline";
import type { OperationDocument } from "@/lib/domain/types";
import { fileSize } from "@/lib/format";
import type { OperationView } from "@/lib/selectors";
import { FileButton } from "./file-button";

export function Documents({ op }: { op: OperationView }) {
  const { me, api, run } = usePlatform();
  const [observing, setObserving] = useState<OperationDocument | null>(null);
  const [note, setNote] = useState("");
  const advisor = me.role === "asesor" && op.advisorId === me.id;
  const editable = (advisor || me.role === "cliente") && ["en_revision", "aprobada", "documentacion"].includes(op.status);
  const verified = op.documents.filter((d) => d.status === "verificado").length;

  return (
    <Card title="Documentación" action={<p className="text-sm text-body">{verified} de {op.documents.length} verificados</p>}>
      <ul id={`documentos-${op.id}`} className="scroll-mt-28 divide-y divide-line">
        {op.documents.map((doc) => {
          const { label, hint } = DOCUMENTS[doc.kind];
          const status = DOCUMENT_STATUS[doc.status];
          return (
            <li key={doc.id} className="py-4 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                <div className="min-w-0">
                  <h3 className="text-[15px]">{label}</h3>
                  <p className="text-sm wrap-anywhere text-body">
                    {!doc.fileName ? (
                      hint
                    ) : doc.fileUrl ? (
                      <a href={doc.fileUrl} target="_blank" rel="noreferrer" className="text-brand hover:underline">{doc.fileName}</a>
                    ) : (
                      doc.fileName
                    )}
                    {doc.fileSize && ` · ${fileSize(doc.fileSize)}`}
                  </p>
                </div>
                <Badge tone={status.tone}>{status.label}</Badge>
              </div>
              {doc.note && <p className="mt-3 rounded-control bg-bad-soft px-4 py-2.5 text-sm">{doc.note}</p>}
              {editable && (
                <div className="mt-3 flex flex-wrap gap-2 empty:hidden">
                  {advisor && doc.status === "cargado" && (
                    <>
                      <Button size="sm" onClick={() => run(() => api.verifyDocument(me.id, doc.id), `${label}: verificado.`)}>Verificar</Button>
                      <Button size="sm" variant="outline" onClick={() => { setNote(""); setObserving(doc); }}>Pedir corrección</Button>
                    </>
                  )}
                  {doc.status !== "verificado" && (
                    <FileButton label={doc.fileName ? "Reemplazar" : "Subir archivo"} describedAs={label} onFile={(file) => run(() => api.uploadDocument(me.id, doc.id, file), `${label}: archivo cargado.`)} />
                  )}
                  {doc.fileName && (advisor || doc.status !== "verificado") && (
                    <Button size="sm" variant="ghost" aria-label={`Quitar archivo: ${label}`} onClick={() => run(() => api.removeDocumentFile(me.id, doc.id), `${label}: archivo quitado.`)}>
                      Quitar
                    </Button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {observing && (
        <Dialog title={`Pedir corrección: ${DOCUMENTS[observing.kind].label}`} onClose={() => setObserving(null)}>
          <DialogForm
            submit="Pedir corrección"
            onClose={() => setObserving(null)}
            onSubmit={async () => {
              if ((await run(() => api.observeDocument(me.id, observing.id, note), "Le pedimos la corrección al cliente.")).ok) setObserving(null);
            }}
          >
            <Field label="Qué hay que corregir" hint="Lo va a leer el cliente."><Textarea value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          </DialogForm>
        </Dialog>
      )}
    </Card>
  );
}
