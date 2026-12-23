"use client";

import { CircleAlert, CircleCheck } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { getDataSource } from "@/lib/data";
import type { QuoteInput } from "@/lib/domain/credit";
import type { ClientType, OperationType, User } from "@/lib/domain/types";
import { roleFromPath } from "@/lib/roles";
import type { Snapshot } from "@/lib/selectors";
import { createPlatform, RuleError, type Platform } from "@/lib/services/platform";

export interface QuoteDraft extends QuoteInput {
  type: OperationType;
  clientType: ClientType;
}

interface PlatformContext {
  data: Snapshot;
  me: User;
  api: Platform;
  /** Ejecuta una acción, refresca los datos y avisa el resultado. */
  run<T>(action: () => Promise<T>, success?: string): Promise<{ ok: true; value: T } | { ok: false }>;
  switchUser(id: string): void;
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

async function readSnapshot(): Promise<Snapshot> {
  const ds = getDataSource();
  const [users, dealers, operations, documents, events, settings] = await Promise.all([
    ds.users.list(),
    ds.dealers.list(),
    ds.operations.list(),
    ds.documents.list(),
    ds.events.list(),
    ds.settings.list(),
  ]);
  return { users, dealers, operations, documents, events, settings: settings[0], now: new Date() };
}

interface Toast {
  id: number;
  text: string;
  error: boolean;
}

export function PlatformProvider({ children, fallback }: { children: React.ReactNode; fallback: React.ReactNode }) {
  const [data, setData] = useState<Snapshot | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [toast, setToast] = useState<Toast | null>(null);
  const toastId = useRef(0);
  const api = useMemo(() => createPlatform(getDataSource()), []);

  useEffect(() => {
    let alive = true;
    readSnapshot().then((snapshot) => {
      if (!alive) return;
      // Al entrar directo a una dirección, se arranca con el rol de esa pantalla.
      const role = roleFromPath(window.location.pathname) ?? "admin";
      setData(snapshot);
      setUserId(snapshot.users.find((u) => u.role === role && u.active)!.id);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Mantiene al día los "hace 5 min" de la cola.
  useEffect(() => {
    const timer = setInterval(() => setData((d) => d && { ...d, now: new Date() }), 60_000);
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

  const run = useCallback<PlatformContext["run"]>(
    async (action, success) => {
      try {
        const value = await action();
        setData(await readSnapshot());
        if (success) notify(success);
        return { ok: true, value };
      } catch (error) {
        if (!(error instanceof RuleError)) console.error(error);
        notify(error instanceof RuleError ? error.message : "No pudimos guardar el cambio. Probá de nuevo.", true);
        return { ok: false };
      }
    },
    [notify],
  );

  const me = data?.users.find((u) => u.id === userId);

  // Si el admin quitó la moneda o el plazo elegidos, la cotización no los sigue ofreciendo.
  const settings = data?.settings;
  const currentDraft: QuoteDraft = settings
    ? {
        ...draft,
        currency: settings.currencies.includes(draft.currency) ? draft.currency : settings.currencies[0],
        term: draft.term !== null && settings.terms.includes(draft.term) ? draft.term : null,
      }
    : draft;

  return (
    <>
      {data && me ? (
        <Context.Provider value={{ data, me, api, run, switchUser: setUserId, draft: currentDraft, setDraft }}>
          {children}
        </Context.Provider>
      ) : (
        fallback
      )}
      <div className="pointer-events-none fixed inset-x-4 bottom-6 z-50 flex justify-center" popover="manual" ref={(el) => {
        // En la capa superior, para que se vea también sobre los diálogos abiertos.
        if (!el) return;
        if (el.matches(":popover-open")) el.hidePopover();
        if (toast) el.showPopover();
      }} style={{ background: "none", border: 0, width: "auto", margin: 0, padding: 0, overflow: "visible", top: "auto" }}>
        <div role={toast?.error ? "alert" : "status"}>
          {toast && (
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
