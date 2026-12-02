import type { Vehicle } from "@/lib/types";
import { Field, Select } from "@/components/ui";

export function VehicleSelect({
  vehicles,
  value,
  defaultValue,
  onChange,
  name = "vehicle_id",
  label = "Vehicle",
  allowAll = false,
  error,
}: {
  vehicles: Pick<Vehicle, "id" | "make" | "model" | "year" | "nickname">[];
  value?: string;
  defaultValue?: string | null;
  onChange?: (id: string) => void;
  name?: string;
  label?: string;
  allowAll?: boolean;
  error?: string;
}) {
  return (
    <Field label={label} name={name} error={error}>
      <Select
        id={name}
        name={name}
        value={value}
        defaultValue={value === undefined ? (defaultValue ?? "") : undefined}
        onChange={onChange ? (e) => onChange(e.target.value) : undefined}
        required={!allowAll}
      >
        {allowAll ? <option value="">All vehicles</option> : <option value="" disabled>Select a vehicle</option>}
        {vehicles.map((v) => (
          <option key={v.id} value={v.id}>
            {v.nickname ? `${v.nickname} — ` : ""}
            {v.year} {v.make} {v.model}
          </option>
        ))}
      </Select>
    </Field>
  );
}
