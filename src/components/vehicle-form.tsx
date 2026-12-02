"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Combobox, type ComboOption } from "@/components/combobox";
import { SubmitButton } from "@/components/form-bits";
import { Alert, Field, FormMessage, Input, Select } from "@/components/ui";
import { FUEL_TYPES, TRANSMISSIONS } from "@/lib/constants";
import { compressImage, uploadToMyFolder } from "@/lib/image-client";
import type { ActionState, Vehicle } from "@/lib/types";

const CUSTOM = "__custom__";

type MakeOpt = { name: string; source: string; country?: string };
type ModelOpt = { name: string; source: string; discontinued?: boolean };

export function VehicleForm({
  action,
  vehicle,
  submitLabel,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  vehicle?: Vehicle;
  submitLabel: string;
}) {
  const [state, formAction] = useActionState(action, {});
  const fe = state.fieldErrors ?? {};

  const [makes, setMakes] = useState<MakeOpt[]>([]);
  const [makesLoading, setMakesLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [make, setMake] = useState(vehicle?.make ?? "");
  const [customMake, setCustomMake] = useState("");
  const [models, setModels] = useState<ModelOpt[]>([]);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [model, setModel] = useState(vehicle ? (vehicle.is_custom_model ? CUSTOM : vehicle.model) : "");
  const [customModel, setCustomModel] = useState(vehicle?.is_custom_model ? vehicle.model : "");
  const [imagePath, setImagePath] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);

  // Load makes once (loadModelsRef lets this effect call the latest loadModels)
  const loadModelsRef = useRef<(m: string) => void>(() => {});
  useEffect(() => {
    let cancelled = false;
    fetch("/api/catalog/makes")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: { makes: MakeOpt[] }) => {
        if (cancelled) return;
        setMakes(d.makes);
        // An existing vehicle whose make is not in the catalog → treat as custom make
        if (vehicle && !d.makes.some((m) => m.name.toLowerCase() === vehicle.make.toLowerCase())) {
          setMake(CUSTOM);
          setCustomMake(vehicle.make);
        } else if (vehicle) {
          loadModelsRef.current(vehicle.make);
        }
      })
      .catch(() => !cancelled && setCatalogError("Could not load the vehicle catalog. You can still type a custom brand and model."))
      .finally(() => !cancelled && setMakesLoading(false));
    return () => {
      cancelled = true;
    };
  }, [vehicle]);

  // Dependent dropdown: load the models of the chosen brand
  const latestMake = useRef("");
  function loadModels(forMake: string) {
    latestMake.current = forMake;
    setModels([]);
    if (!forMake || forMake === CUSTOM) return;
    setModelsLoading(true);
    fetch(`/api/catalog/models?make=${encodeURIComponent(forMake)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: { models: ModelOpt[] }) => latestMake.current === forMake && setModels(d.models))
      .catch(() => latestMake.current === forMake && setModels([]))
      .finally(() => latestMake.current === forMake && setModelsLoading(false));
  }
  useEffect(() => {
    loadModelsRef.current = loadModels;
  });

  const makeOptions: ComboOption[] = makes.map((m) => ({
    value: m.name,
    label: m.name,
    hint: m.source === "curated_india" ? m.country : "International (NHTSA)",
  }));
  const modelOptions: ComboOption[] = models.map((m) => ({
    value: m.name,
    label: m.name,
    hint: m.discontinued ? "Discontinued" : m.source === "nhtsa_vpic" ? "NHTSA" : undefined,
  }));

  const finalMake = make === CUSTOM ? customMake.trim() : make;
  const isCustomModel = model === CUSTOM || make === CUSTOM;
  const finalModel = isCustomModel ? customModel.trim() : model;

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setUploadMsg(null);
    try {
      const small = await compressImage(file, 1280, 0.82);
      const path = await uploadToMyFolder(small, "vehicles");
      setImagePath(path);
      setUploadMsg("Photo uploaded.");
    } catch (e) {
      setUploadMsg(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  const currentYear = new Date().getFullYear();

  return (
    <form action={formAction} className="space-y-6" noValidate>
      <FormMessage state={state} />
      {catalogError && <Alert tone="warning">{catalogError}</Alert>}

      <input type="hidden" name="make" value={finalMake} />
      <input type="hidden" name="model" value={finalModel} />
      <input type="hidden" name="is_custom_model" value={String(isCustomModel)} />
      <input type="hidden" name="image_path" value={imagePath} />

      <div className="grid gap-5 md:grid-cols-2">
        <Field label="Brand" name="make-combo" error={fe.make}>
          <Combobox
            id="make-combo"
            options={makeOptions}
            value={make}
            loading={makesLoading}
            placeholder="Search brand, e.g. Toyota"
            onChange={(v) => {
              setMake(v);
              setModel("");
              setCustomModel("");
              loadModels(v);
            }}
            extraOption={{ value: CUSTOM, label: "Other / brand not listed" }}
          />
        </Field>
        {make === CUSTOM && (
          <Field label="Brand name" name="custom-make">
            <Input id="custom-make" value={customMake} onChange={(e) => setCustomMake(e.target.value)} maxLength={60} />
          </Field>
        )}

        <Field label="Model" name="model-combo" error={fe.model}>
          <Combobox
            id="model-combo"
            options={modelOptions}
            value={make === CUSTOM ? CUSTOM : model}
            disabled={!make || make === CUSTOM}
            loading={modelsLoading}
            placeholder={make ? "Search model, e.g. Fortuner" : "Select a brand first"}
            onChange={setModel}
            emptyText="No models found — use “Other”"
            extraOption={{ value: CUSTOM, label: "Other / add custom model" }}
          />
        </Field>
        {isCustomModel && (
          <Field label="Model name" name="custom-model" hint="(as written on your RC)">
            <Input id="custom-model" value={customModel} onChange={(e) => setCustomModel(e.target.value)} maxLength={80} />
          </Field>
        )}

        <Field label="Variant" name="variant" hint="(optional, e.g. VX CVT)" error={fe.variant}>
          <Input id="variant" name="variant" defaultValue={vehicle?.variant ?? ""} maxLength={80} />
        </Field>
        <Field label="Manufacturing year" name="year" error={fe.year}>
          <Select id="year" name="year" defaultValue={vehicle?.year ?? ""} required>
            <option value="" disabled>
              Select year
            </option>
            {Array.from({ length: currentYear + 2 - 1950 }, (_, i) => currentYear + 1 - i).map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Fuel type" name="fuel_type" error={fe.fuel_type}>
          <Select id="fuel_type" name="fuel_type" defaultValue={vehicle?.fuel_type ?? ""} required>
            <option value="" disabled>
              Select fuel
            </option>
            {FUEL_TYPES.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Transmission" name="transmission" error={fe.transmission}>
          <Select id="transmission" name="transmission" defaultValue={vehicle?.transmission ?? ""} required>
            <option value="" disabled>
              Select transmission
            </option>
            {TRANSMISSIONS.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Odometer reading (km)" name="odometer_km" error={fe.odometer_km}>
          <Input id="odometer_km" name="odometer_km" type="number" inputMode="numeric" min={0} max={2000000} defaultValue={vehicle?.odometer_km ?? ""} />
        </Field>
        <Field label="Nickname" name="nickname" hint="(optional)" error={fe.nickname}>
          <Input id="nickname" name="nickname" defaultValue={vehicle?.nickname ?? ""} maxLength={60} placeholder="e.g. Family car" />
        </Field>
        <Field label="Registration number" name="registration" hint="(optional)" error={fe.registration}>
          <Input id="registration" name="registration" defaultValue={vehicle?.registration ?? ""} maxLength={20} placeholder="e.g. TS09AB1234" />
        </Field>
        <Field label="Purchase date" name="purchase_date" hint="(optional)" error={fe.purchase_date}>
          <Input id="purchase_date" name="purchase_date" type="date" defaultValue={vehicle?.purchase_date ?? ""} />
        </Field>
        <Field label="Last service date" name="last_service_date" hint="(optional)" error={fe.last_service_date}>
          <Input id="last_service_date" name="last_service_date" type="date" defaultValue={vehicle?.last_service_date ?? ""} />
        </Field>
        <Field label="Vehicle photo" name="photo" hint="(optional, JPEG/PNG/WebP)">
          <Input
            id="photo"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => onPhoto(e.target.files?.[0])}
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

      <div className="flex gap-3">
        <SubmitButton disabled={uploading}>{submitLabel}</SubmitButton>
      </div>
    </form>
  );
}
