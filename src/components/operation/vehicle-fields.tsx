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

type Errors = Partial<Record<keyof VehicleDraft, string>>;

/** Marca, modelo y año. `locked`: ya los completó la patente y se ven en gris. */
export function CarFields({ value, onValue, errors = {}, locked = false }: { value: VehicleDraft; onValue(value: VehicleDraft): void; errors?: Errors; locked?: boolean }) {
  const set = (patch: Partial<VehicleDraft>) => onValue({ ...value, ...patch });
  const lock = { readOnly: locked, "aria-readonly": locked };
  return (
    <>
      <Field label="Marca" error={errors.brand}>
        <Input name="brand" {...lock} aria-invalid={!!errors.brand} value={value.brand} onChange={(e) => set({ brand: e.target.value })} placeholder="Toyota" />
      </Field>
      <Field label="Modelo" error={errors.model}>
        <Input name="model" {...lock} aria-invalid={!!errors.model} value={value.model} onChange={(e) => set({ model: e.target.value })} placeholder="Corolla XEi" />
      </Field>
      <Field label="Año" error={errors.year}>
        <Input name="year" {...lock} aria-invalid={!!errors.year} inputMode="numeric" maxLength={4} value={value.year} onChange={(e) => set({ year: e.target.value.replace(/\D/g, "") })} placeholder="2021" />
      </Field>
    </>
  );
}

export function VehicleFields({ value, onValue, plateRequired }: { value: VehicleDraft; onValue(value: VehicleDraft): void; plateRequired: boolean }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <CarFields value={value} onValue={onValue} />
      <Field label="Patente" hint={plateRequired ? undefined : "Dejala vacía si es un 0 km."}>
        <Input name="plate" value={value.plate} maxLength={9} onChange={(e) => onValue({ ...value, plate: e.target.value.toUpperCase() })} placeholder="AB123CD" />
      </Field>
    </div>
  );
}
