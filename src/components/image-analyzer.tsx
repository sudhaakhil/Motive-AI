"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PhotoPicker } from "@/components/photo-picker";
import { VehicleSelect } from "@/components/vehicle-select";
import { Alert, Button, Field, Spinner, Textarea } from "@/components/ui";
import { compressImage } from "@/lib/image-client";
import type { Vehicle } from "@/lib/types";

/**
 * Shared client workflow for the Damage Scanner and Warning-Light analysis:
 * pick vehicle → take/choose photo → compress in browser → POST to a server API → open the report.
 */
export function ImageAnalyzer({
  endpoint,
  reportBase,
  vehicles,
  defaultVehicleId,
  photoLabel,
  noteLabel,
  notePlaceholder,
  submitLabel,
}: {
  endpoint: string;
  reportBase: string;
  vehicles: Pick<Vehicle, "id" | "make" | "model" | "year" | "nickname">[];
  defaultVehicleId: string | null;
  photoLabel: string;
  noteLabel: string;
  notePlaceholder: string;
  submitLabel: string;
}) {
  const router = useRouter();
  const [vehicleId, setVehicleId] = useState(defaultVehicleId ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState("");
  const [status, setStatus] = useState<"idle" | "preparing" | "analysing">("idle");
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setError(null);
    if (!vehicleId) return setError("Select a vehicle first.");
    if (!file) return setError("Take or choose a photo first.");
    try {
      setStatus("preparing");
      const small = await compressImage(file);
      const fd = new FormData();
      fd.append("vehicleId", vehicleId);
      fd.append("image", small);
      fd.append("note", note);
      setStatus("analysing");
      const res = await fetch(endpoint, { method: "POST", body: fd });
      const data = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
      if (!res.ok || !data.id) throw new Error(data.error ?? "Analysis failed. Please try again.");
      router.push(`${reportBase}/${data.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Analysis failed.");
      setStatus("idle");
    }
  }

  const busy = status !== "idle";

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <PhotoPicker file={file} onFile={setFile} label={photoLabel} />
      <div className="space-y-5">
        <VehicleSelect vehicles={vehicles} value={vehicleId} onChange={setVehicleId} name="vehicleId" />
        <Field label={noteLabel} name="note" hint="(optional)">
          <Textarea
            id="note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            placeholder={notePlaceholder}
          />
        </Field>
        {error && <Alert tone="warning">{error}</Alert>}
        <Button onClick={submit} disabled={busy} className="w-full" aria-busy={busy}>
          {busy ? (
            <>
              <Spinner /> {status === "preparing" ? "Preparing photo…" : "AI is analysing… (up to 30 s)"}
            </>
          ) : (
            submitLabel
          )}
        </Button>
        <p className="text-xs leading-5 text-white/40">
          Your photo is stored privately in your account and sent to the configured AI provider for analysis. Location
          metadata is removed in your browser before upload.
        </p>
      </div>
    </div>
  );
}
