export const FUEL_TYPES = [
  { value: "petrol", label: "Petrol" },
  { value: "diesel", label: "Diesel" },
  { value: "cng", label: "CNG" },
  { value: "lpg", label: "LPG" },
  { value: "electric", label: "Electric" },
  { value: "hybrid", label: "Hybrid" },
  { value: "plug_in_hybrid", label: "Plug-in Hybrid" },
  { value: "other", label: "Other" },
] as const;

export const TRANSMISSIONS = [
  { value: "manual", label: "Manual" },
  { value: "automatic", label: "Automatic (torque converter)" },
  { value: "amt", label: "AMT" },
  { value: "cvt", label: "CVT" },
  { value: "dct", label: "DCT" },
  { value: "other", label: "Other" },
] as const;

export const SERVICE_TYPES = [
  { value: "general_service", label: "General service" },
  { value: "oil_change", label: "Oil change" },
  { value: "repair", label: "Repair" },
  { value: "inspection", label: "Inspection" },
  { value: "tyres", label: "Tyres" },
  { value: "battery", label: "Battery" },
  { value: "body_work", label: "Body work" },
  { value: "ac_service", label: "AC service" },
  { value: "other", label: "Other" },
] as const;

export const MAINTENANCE_ITEMS = [
  { value: "engine_oil", label: "Engine oil" },
  { value: "oil_filter", label: "Oil filter" },
  { value: "air_filter", label: "Air filter" },
  { value: "cabin_filter", label: "Cabin (AC) filter" },
  { value: "fuel_filter", label: "Fuel filter" },
  { value: "tyres", label: "Tyre replacement" },
  { value: "tyre_rotation", label: "Tyre rotation" },
  { value: "brake_inspection", label: "Brake inspection" },
  { value: "battery", label: "Battery check / replacement" },
  { value: "coolant", label: "Coolant" },
  { value: "general_service", label: "General service" },
  { value: "insurance_expiry", label: "Insurance expiry" },
  { value: "puc_expiry", label: "PUC certificate expiry" },
  { value: "other", label: "Other" },
] as const;

export const INTERVAL_SOURCES = [
  { value: "user", label: "My own interval" },
  { value: "owner_manual", label: "From my owner's manual" },
  { value: "manufacturer_verified", label: "Manufacturer verified (service booklet / official site)" },
] as const;

/**
 * Repair specialties used for "smart repair matching".
 * AI reports must choose from these keys; the Repair Finder knows how to search for each.
 */
export const REPAIR_CATEGORIES = [
  { value: "general_mechanic", label: "General mechanic" },
  { value: "body_shop", label: "Body shop / denting & painting" },
  { value: "tyre_shop", label: "Tyre & wheel shop" },
  { value: "battery_specialist", label: "Battery specialist" },
  { value: "ac_repair", label: "Automotive AC repair" },
  { value: "auto_electrician", label: "Auto electrician" },
  { value: "glass_repair", label: "Windshield / glass repair" },
  { value: "authorized_service", label: "Authorized service centre / dealer" },
  { value: "towing", label: "Towing / roadside assistance" },
] as const;

export type RepairCategory = (typeof REPAIR_CATEGORIES)[number]["value"];

export const REPAIR_STATUSES = [
  { value: "open", label: "Open" },
  { value: "in_repair", label: "In repair" },
  { value: "needs_verification", label: "Needs verification" },
  { value: "unresolved", label: "Unresolved" },
  { value: "resolved", label: "Resolved" },
] as const;

export function labelOf<T extends { value: string; label: string }>(
  list: readonly T[],
  value: string | null | undefined
) {
  return list.find((i) => i.value === value)?.label ?? value ?? "—";
}

export const RADIUS_OPTIONS_KM = [5, 10, 25, 50] as const;
