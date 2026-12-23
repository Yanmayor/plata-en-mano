import { Field, Input } from "@/components/ui/form";
import type { Vehicle } from "@/lib/domain/types";

export interface VehicleDraft {
  brand: string;
  model: string;
  year: string;
  plate: string;
}

export const EMPTY_VEHICLE: VehicleDraft = { brand: "", model: "", year: "", plate: "" };

export const toVehicle = (draft: VehicleDraft): Vehicle => ({
  brand: draft.brand,
  model: draft.model,
  year: Number(draft.year),
  plate: draft.plate.trim() || null,
});

export function VehicleFields({ value, onValue, plateRequired }: { value: VehicleDraft; onValue(value: VehicleDraft): void; plateRequired: boolean }) {
  const set = (patch: Partial<VehicleDraft>) => onValue({ ...value, ...patch });
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <Field label="Marca">
        <Input value={value.brand} onChange={(e) => set({ brand: e.target.value })} placeholder="Toyota" />
      </Field>
      <Field label="Modelo">
        <Input value={value.model} onChange={(e) => set({ model: e.target.value })} placeholder="Corolla XEi" />
      </Field>
      <Field label="Año">
        <Input inputMode="numeric" maxLength={4} value={value.year} onChange={(e) => set({ year: e.target.value.replace(/\D/g, "") })} placeholder="2021" />
      </Field>
      <Field label="Patente" hint={plateRequired ? undefined : "Dejala vacía si es un 0 km."}>
        <Input value={value.plate} maxLength={9} onChange={(e) => set({ plate: e.target.value.toUpperCase() })} placeholder="AB123CD" />
      </Field>
    </div>
  );
}
