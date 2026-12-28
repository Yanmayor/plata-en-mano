"use client";

import { CircleAlert, CircleCheck, LoaderCircle } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { refreshPlatform } from "@/app/(plataforma)/actions";
import type { QuoteInput } from "@/lib/domain/credit";
import type { ClientType, OperationType, User } from "@/lib/domain/types";
import { createRemotePlatform, type RemotePlatform } from "@/lib/remote-platform";
import type { Snapshot } from "@/lib/selectors";
import { RuleError } from "@/lib/services/platform";

export interface QuoteDraft extends QuoteInput {
  type: OperationType;
  clientType: ClientType;
}

interface PlatformContext {
  data: Snapshot;
  me: User;
  api: RemotePlatform;
  /**
   * Ejecuta una acción y avisa el resultado. Los datos nuevos llegan con la respuesta.
   * De a una por vez: mientras se guarda, los demás clics no hacen nada.
   */
  run<T>(action: () => Promise<T>, success?: string): Promise<{ ok: true; value: T } | { ok: false }>;
  draft: QuoteDraft;
  setDraft(draft: QuoteDraft): void;
}

const EMPTY_DRAFT: QuoteDraft = {
  type: "compra",
  currency: "ARS",
  amount: null,
  vehicleValue: null,
  term: 9,
  clientType: "particular",
};

const Context = createContext<PlatformContext | null>(null);

/** Al volver a la pestaña se buscan los cambios de los demás, si pasó este tiempo. */
const STALE_MS = 10_000;

const noSubscription = () => () => {};

interface Toast {
  id: number;
  text: string;
  error: boolean;
}

export function PlatformProvider({ userId, initial, children, fallback }: {
  userId: string;
  initial: Snapshot;
  children: React.ReactNode;
  fallback: React.ReactNode;
}) {
  const [data, setData] = useState(initial);
  // Las fechas y horas se dibujan en el navegador, con la hora de la persona y no la del servidor.
  const inBrowser = useSyncExternalStore(noSubscription, () => true, () => false);
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [toast, setToast] = useState<Toast | null>(null);
  const toastId = useRef(0);
  const api = useMemo(() => createRemotePlatform(setData), []);

  const updatedAt = useRef(0);
  useEffect(() => {
    updatedAt.current = Date.now();
  }, [data.operations]);

  useEffect(() => {
    const refresh = async () => {
      const before = updatedAt.current;
      if (document.visibilityState !== "visible" || Date.now() - before < STALE_MS) return;
      try {
        const snapshot = await refreshPlatform();
        // Sin sesión, al recargar se llega a la pantalla de ingreso.
        if (!snapshot) return window.location.reload();
        // Si en el medio se guardó algo, esa respuesta es más nueva.
        if (updatedAt.current === before) setData(snapshot);
      } catch {
        // Sin conexión: se sigue con lo que hay y se reintenta la próxima vez.
      }
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  // Mantiene al día los "hace 5 min" de la cola.
  useEffect(() => {
    const timer = setInterval(() => setData((d) => ({ ...d, now: new Date() })), 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), toast.error ? 6000 : 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  const notify = useCallback((text: string, error = false) => {
    toastId.current += 1;
    setToast({ id: toastId.current, text, error });
  }, []);

  // La referencia frena el segundo clic al instante; el estado muestra el aviso.
  const running = useRef(false);
  const [saving, setSaving] = useState(false);
  const run = useCallback<PlatformContext["run"]>(
    async (action, success) => {
      if (running.current) return { ok: false };
      running.current = true;
      setSaving(true);
      try {
        const value = await action();
        if (success) notify(success);
        return { ok: true, value };
      } catch (error) {
        if (!(error instanceof RuleError)) console.error(error);
        notify(error instanceof RuleError ? error.message : "No pudimos guardar el cambio. Probá de nuevo.", true);
        return { ok: false };
      } finally {
        running.current = false;
        setSaving(false);
      }
    },
    [notify],
  );

  const me = data.users.find((u) => u.id === userId);

  // Si el admin quitó la moneda o el plazo elegidos, la cotización no los sigue ofreciendo.
  const { settings } = data;
  const currentDraft: QuoteDraft = {
    ...draft,
    currency: settings.currencies.includes(draft.currency) ? draft.currency : settings.currencies[0],
    term: draft.term !== null && settings.terms.includes(draft.term) ? draft.term : null,
  };

  return (
    <>
      {inBrowser && me ? (
        <Context.Provider value={{ data, me, api, run, draft: currentDraft, setDraft }}>
          {children}
        </Context.Provider>
      ) : (
        fallback
      )}
      <div className="pointer-events-none fixed inset-x-4 bottom-6 z-50 flex justify-center" popover="manual" ref={(el) => {
        // En la capa superior, para que se vea también sobre los diálogos abiertos.
        if (!el) return;
        if (el.matches(":popover-open")) el.hidePopover();
        if (toast || saving) el.showPopover();
      }} style={{ background: "none", border: 0, width: "auto", margin: 0, padding: 0, overflow: "visible", top: "auto" }}>
        <div role={toast?.error && !saving ? "alert" : "status"}>
          {saving ? (
            <p className="toast flex items-center gap-2.5 rounded-control bg-ink px-4 py-3 text-sm text-white shadow-float">
              <LoaderCircle className="size-4.5 shrink-0 animate-spin" aria-hidden />
              Guardando…
            </p>
          ) : toast && (
            <p key={toast.id} className="toast flex max-w-md items-start gap-2.5 rounded-control bg-ink px-4 py-3 text-sm text-white shadow-float">
              {toast.error ? (
                <CircleAlert className="mt-px size-4.5 shrink-0 text-[#ff8a80]" aria-hidden />
              ) : (
                <CircleCheck className="mt-px size-4.5 shrink-0 text-[#5fd39b]" aria-hidden />
              )}
              {toast.text}
            </p>
          )}
        </div>
      </div>
    </>
  );
}

export function usePlatform(): PlatformContext {
  const context = useContext(Context);
  if (!context) throw new Error("usePlatform se usa dentro de PlatformProvider");
  return context;
}
