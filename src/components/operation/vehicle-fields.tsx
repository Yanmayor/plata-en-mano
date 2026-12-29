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

export function VehicleFields({ value, onValue, plateRequired, errors = {} }: { value: VehicleDraft; onValue(value: VehicleDraft): void; plateRequired: boolean; errors?: Partial<Record<keyof VehicleDraft, string>> }) {
  const set = (patch: Partial<VehicleDraft>) => onValue({ ...value, ...patch });
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <Field label="Marca" error={errors.brand}>
        <Input name="brand" aria-invalid={!!errors.brand} value={value.brand} onChange={(e) => set({ brand: e.target.value })} placeholder="Toyota" />
      </Field>
      <Field label="Modelo" error={errors.model}>
        <Input name="model" aria-invalid={!!errors.model} value={value.model} onChange={(e) => set({ model: e.target.value })} placeholder="Corolla XEi" />
      </Field>
      <Field label="Año" error={errors.year}>
        <Input name="year" aria-invalid={!!errors.year} inputMode="numeric" maxLength={4} value={value.year} onChange={(e) => set({ year: e.target.value.replace(/\D/g, "") })} placeholder="2021" />
      </Field>
      <Field label="Patente" error={errors.plate} hint={plateRequired ? undefined : "Dejala vacía si es un 0 km."}>
        <Input name="plate" aria-invalid={!!errors.plate} value={value.plate} maxLength={9} onChange={(e) => set({ plate: e.target.value.toUpperCase() })} placeholder="AB123CD" />
      </Field>
    </div>
  );
}
