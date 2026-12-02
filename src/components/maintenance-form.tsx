"use client";

import { useActionState, useEffect, useRef } from "react";
import { SubmitButton } from "@/components/form-bits";
import { VehicleSelect } from "@/components/vehicle-select";
import { Field, FormMessage, Input, Select, Textarea } from "@/components/ui";
import { INTERVAL_SOURCES, MAINTENANCE_ITEMS } from "@/lib/constants";
import type { ActionState, Vehicle } from "@/lib/types";

export function MaintenanceForm({
  action,
  vehicles,
  defaultVehicleId,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  vehicles: Pick<Vehicle, "id" | "make" | "model" | "year" | "nickname">[];
  defaultVehicleId: string | null;
}) {
  const [state, formAction] = useActionState(action, {});
  const formRef = useRef<HTMLFormElement>(null);
  const fe = state.fieldErrors ?? {};

  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <div className="grid gap-4 md:grid-cols-2">
        <VehicleSelect vehicles={vehicles} defaultValue={defaultVehicleId} error={fe.vehicle_id} />
        <Field label="Item" name="item" error={fe.item}>
          <Select id="item" name="item" defaultValue="engine_oil">
            {MAINTENANCE_ITEMS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Custom label" name="label" hint="(optional)" error={fe.label}>
          <Input id="label" name="label" maxLength={80} placeholder="e.g. Synthetic oil 5W-30" />
        </Field>
        <Field label="Where does this interval come from?" name="interval_source" error={fe.interval_source}>
          <Select id="interval_source" name="interval_source" defaultValue="user">
            {INTERVAL_SOURCES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Every (km)" name="interval_km" hint="(optional)" error={fe.interval_km}>
          <Input id="interval_km" name="interval_km" type="number" inputMode="numeric" min={100} placeholder="e.g. 10000" />
        </Field>
        <Field label="Every (months)" name="interval_months" hint="(optional)" error={fe.interval_months}>
          <Input id="interval_months" name="interval_months" type="number" inputMode="numeric" min={1} max={120} placeholder="e.g. 12" />
        </Field>
        <Field label="Last done on" name="last_done_date" hint="(optional)" error={fe.last_done_date}>
          <Input id="last_done_date" name="last_done_date" type="date" />
        </Field>
        <Field label="Last done at (km)" name="last_done_km" hint="(optional)" error={fe.last_done_km}>
          <Input id="last_done_km" name="last_done_km" type="number" inputMode="numeric" min={0} />
        </Field>
        <Field label="Fixed due date" name="due_date" hint="(for insurance / PUC expiry)" error={fe.due_date}>
          <Input id="due_date" name="due_date" type="date" />
        </Field>
        <Field label="Notes" name="notes" hint="(optional)" error={fe.notes}>
          <Textarea id="notes" name="notes" maxLength={1000} className="min-h-11" />
        </Field>
      </div>
      <p className="text-xs text-white/45">
        Motive AI never invents service schedules. Use the interval from your owner&apos;s manual / service booklet, or your
        own preference.
      </p>
      <SubmitButton>Add maintenance item</SubmitButton>
    </form>
  );
}
