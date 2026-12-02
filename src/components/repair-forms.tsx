"use client";

import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";
import { SubmitButton } from "@/components/form-bits";
import { VehicleSelect } from "@/components/vehicle-select";
import { Alert, Button, Field, FormMessage, Input, Select, Spinner, Textarea } from "@/components/ui";
import { REPAIR_CATEGORIES } from "@/lib/constants";
import { compressImage, uploadToMyFolder } from "@/lib/image-client";
import type { ActionState, RepairCase, Vehicle } from "@/lib/types";

export function NewRepairCaseForm({
  action,
  vehicles,
  defaultVehicleId,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  vehicles: Pick<Vehicle, "id" | "make" | "model" | "year" | "nickname">[];
  defaultVehicleId: string | null;
}) {
  const [state, formAction] = useActionState(action, {});
  const fe = state.fieldErrors ?? {};
  return (
    <form action={formAction} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="source_type" value="manual" />
      <VehicleSelect vehicles={vehicles} defaultValue={defaultVehicleId} error={fe.vehicle_id} />
      <Field label="Problem" name="title" error={fe.title}>
        <Input id="title" name="title" maxLength={200} placeholder="e.g. Squealing noise when braking" required />
      </Field>
      <Field label="Details / symptoms" name="description" hint="(optional)" error={fe.description}>
        <Textarea id="description" name="description" maxLength={4000} placeholder="When does it happen? Speed, weather, sounds…" />
      </Field>
      <Field label="Likely repair specialty" name="repair_category" hint="(optional)" error={fe.repair_category}>
        <Select id="repair_category" name="repair_category" defaultValue="">
          <option value="">Not sure</option>
          {REPAIR_CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </Select>
      </Field>
      <SubmitButton>Create repair case</SubmitButton>
    </form>
  );
}

export function VerificationForm({
  action,
  repair,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  repair: Pick<RepairCase, "mechanic_work" | "workshop_name" | "symptom_persists" | "verification_notes" | "after_image_paths" | "status">;
}) {
  const [state, formAction] = useActionState(action, {});
  const [paths, setPaths] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);
  const [persists, setPersists] = useState(repair.symptom_persists ?? "");
  const fe = state.fieldErrors ?? {};
  const remaining = 6 - (repair.after_image_paths?.length ?? 0) - paths.length;

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true);
    setUploadMsg(null);
    try {
      const added: string[] = [];
      for (const f of Array.from(files).slice(0, Math.max(0, remaining))) {
        const small = await compressImage(f);
        added.push(await uploadToMyFolder(small, "repairs"));
      }
      setPaths((p) => [...p, ...added]);
      setUploadMsg(`${added.length} photo(s) uploaded.`);
    } catch (e) {
      setUploadMsg(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="after_image_paths" value={paths.join(",")} />
      <Field label="What did the mechanic repair?" name="mechanic_work" error={fe.mechanic_work}>
        <Textarea id="mechanic_work" name="mechanic_work" defaultValue={repair.mechanic_work ?? ""} maxLength={4000} placeholder="e.g. Replaced front brake pads, resurfaced rotors" />
      </Field>
      <Field label="Workshop" name="workshop_name" hint="(optional)" error={fe.workshop_name}>
        <Input id="workshop_name" name="workshop_name" defaultValue={repair.workshop_name ?? ""} maxLength={120} />
      </Field>
      <fieldset>
        <legend className="mb-1.5 text-sm text-white/80">Does the original symptom remain?</legend>
        <div className="flex flex-wrap gap-2">
          {[
            ["no", "No, it's gone"],
            ["yes", "Yes, still there"],
            ["unsure", "Not sure yet"],
          ].map(([v, l]) => (
            <label
              key={v}
              className={`cursor-pointer rounded-full border px-4 py-2 text-sm ${persists === v ? "border-white bg-white text-black" : "border-white/15 text-white/75"}`}
            >
              <input type="radio" name="symptom_persists" value={v} checked={persists === v} onChange={() => setPersists(v)} className="sr-only" />
              {l}
            </label>
          ))}
        </div>
        {fe.symptom_persists && <p className="mt-1.5 text-xs underline">{fe.symptom_persists}</p>}
      </fieldset>
      <Field label="After-repair photos" name="after" hint={`(optional, up to ${Math.max(remaining, 0)} more)`}>
        <Input
          id="after"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          disabled={uploading || remaining <= 0}
          onChange={(e) => onFiles(e.target.files)}
          className="pt-2.5 file:mr-3 file:rounded-full file:border-0 file:bg-white file:px-3 file:py-1 file:text-xs file:text-black"
        />
        {(uploading || uploadMsg) && (
          <p className="mt-1.5 text-xs text-white/60" role="status">
            {uploading ? "Uploading…" : uploadMsg}
          </p>
        )}
      </Field>
      <Field label="Notes" name="verification_notes" hint="(optional)" error={fe.verification_notes}>
        <Textarea id="verification_notes" name="verification_notes" defaultValue={repair.verification_notes ?? ""} maxLength={4000} />
      </Field>
      <Field label="Outcome" name="final_status" error={fe.final_status}>
        <Select id="final_status" name="final_status" defaultValue={["resolved", "unresolved", "needs_verification"].includes(repair.status) ? repair.status : "needs_verification"}>
          <option value="resolved" disabled={persists !== "no"}>
            Resolved{persists !== "no" ? " (only if the symptom is gone)" : ""}
          </option>
          <option value="needs_verification">Needs further verification</option>
          <option value="unresolved">Unresolved</option>
        </Select>
      </Field>
      {persists === "yes" && <Alert tone="warning">Because the symptom remains, this case will be saved as unresolved.</Alert>}
      <SubmitButton disabled={uploading}>Save verification</SubmitButton>
    </form>
  );
}

export function AiCompareButton({ repairId, disabledReason }: { repairId: string; disabledReason: string | null }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/repairs/${repairId}/verify`, { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Comparison failed.");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Comparison failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-2">
      <Button variant="secondary" onClick={run} disabled={loading || !!disabledReason}>
        {loading ? <Spinner /> : null} Compare before/after photos with AI
      </Button>
      {disabledReason && <p className="text-xs text-white/45">{disabledReason}</p>}
      {error && <Alert tone="warning">{error}</Alert>}
    </div>
  );
}
