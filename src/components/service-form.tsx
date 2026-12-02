"use client";

import { useActionState, useRef, useState } from "react";
import { SubmitButton } from "@/components/form-bits";
import { VehicleSelect } from "@/components/vehicle-select";
import { Field, FormMessage, Input, Select, Textarea } from "@/components/ui";
import { SERVICE_TYPES } from "@/lib/constants";
import { compressImage, uploadToMyFolder } from "@/lib/image-client";
import type { ActionState, Vehicle } from "@/lib/types";

export function ServiceForm({
  action,
  vehicles,
  defaultVehicleId,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  vehicles: Pick<Vehicle, "id" | "make" | "model" | "year" | "nickname">[];
  defaultVehicleId: string | null;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [invoicePath, setInvoicePath] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);
  // Reset the form after a successful save (done in the action callback, not an effect)
  const [state, formAction] = useActionState(async (prev: ActionState, fd: FormData) => {
    const result = await action(prev, fd);
    if (result.ok) {
      formRef.current?.reset();
      setInvoicePath("");
      setUploadMsg(null);
    }
    return result;
  }, {});
  const fe = state.fieldErrors ?? {};

  async function onInvoice(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setUploadMsg(null);
    try {
      const toUpload = file.type === "application/pdf" ? file : await compressImage(file, 2000, 0.85);
      setInvoicePath(await uploadToMyFolder(toUpload, "invoices"));
      setUploadMsg("Invoice uploaded.");
    } catch (e) {
      setUploadMsg(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <form ref={formRef} action={formAction} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="invoice_path" value={invoicePath} />
      <div className="grid gap-4 md:grid-cols-2">
        <VehicleSelect vehicles={vehicles} defaultValue={defaultVehicleId} error={fe.vehicle_id} />
        <Field label="Service date" name="service_date" error={fe.service_date}>
          <Input id="service_date" name="service_date" type="date" required />
        </Field>
        <Field label="Service type" name="service_type" error={fe.service_type}>
          <Select id="service_type" name="service_type" defaultValue="general_service">
            {SERVICE_TYPES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Odometer (km)" name="odometer_km" hint="(optional)" error={fe.odometer_km}>
          <Input id="odometer_km" name="odometer_km" type="number" inputMode="numeric" min={0} />
        </Field>
        <Field label="Work items" name="items" hint="(comma separated)" error={fe.items}>
          <Input id="items" name="items" placeholder="Engine oil, oil filter, wheel alignment" />
        </Field>
        <div className="grid grid-cols-[1fr_96px] gap-2">
          <Field label="Cost" name="cost" hint="(optional)" error={fe.cost}>
            <Input id="cost" name="cost" type="number" inputMode="decimal" min={0} step="0.01" />
          </Field>
          <Field label="Currency" name="currency" error={fe.currency}>
            <Input id="currency" name="currency" defaultValue="INR" maxLength={3} />
          </Field>
        </div>
        <Field label="Workshop name" name="workshop_name" hint="(optional)" error={fe.workshop_name}>
          <Input id="workshop_name" name="workshop_name" maxLength={120} />
        </Field>
        <Field label="Workshop address" name="workshop_address" hint="(optional)" error={fe.workshop_address}>
          <Input id="workshop_address" name="workshop_address" maxLength={300} />
        </Field>
        <Field label="Notes" name="description" hint="(optional)" error={fe.description}>
          <Textarea id="description" name="description" maxLength={4000} />
        </Field>
        <Field label="Invoice" name="invoice" hint="(optional, image or PDF ≤ 5 MB)">
          <Input
            id="invoice"
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            onChange={(e) => onInvoice(e.target.files?.[0])}
            disabled={uploading}
            className="pt-2.5 file:mr-3 file:rounded-full file:border-0 file:bg-white file:px-3 file:py-1 file:text-xs file:text-black"
          />
          {(uploading || uploadMsg) && (
            <p className="mt-1.5 text-xs text-white/60" role="status">
              {uploading ? "Uploading…" : uploadMsg}
            </p>
          )}
        </Field>
      </div>
      <SubmitButton disabled={uploading}>Save service record</SubmitButton>
    </form>
  );
}
