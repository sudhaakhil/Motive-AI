import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getVehiclesWithDefault } from "@/lib/data";
import { signedUrls } from "@/lib/storage";
import { labelOf, SERVICE_TYPES } from "@/lib/constants";
import type { ServiceRecord } from "@/lib/types";
import { ButtonLink, Card, EmptyState, formatDate, formatKm, formatMoney, PageHeader, SectionTitle, cn } from "@/components/ui";
import { ServiceForm } from "@/components/service-form";
import { ConfirmSubmit } from "@/components/form-bits";
import { Icon } from "@/components/icons";
import { createServiceRecord, deleteServiceRecord } from "./actions";

export const metadata = { title: "Service History" };

export default async function ServiceHistoryPage({ searchParams }: PageProps<"/service-history">) {
  const sp = await searchParams;
  const { user, supabase } = await requireUser();
  const { vehicles, defaultId } = await getVehiclesWithDefault(supabase, user.id);
  const filter = typeof sp.vehicle === "string" && vehicles.some((v) => v.id === sp.vehicle) ? sp.vehicle : "";

  let q = supabase.from("service_records").select("*").order("service_date", { ascending: false }).limit(200);
  if (filter) q = q.eq("vehicle_id", filter);
  const { data } = await q;
  const records = (data ?? []) as ServiceRecord[];
  const invoices = await signedUrls(supabase, records.map((r) => r.invoice_path ?? "").filter(Boolean), 600);
  const byVehicle = new Map(vehicles.map((v) => [v.id, v]));
  const totals = records.reduce<Record<string, number>>((acc, r) => {
    if (r.cost != null) acc[r.currency] = (acc[r.currency] ?? 0) + Number(r.cost);
    return acc;
  }, {});

  return (
    <>
      <PageHeader
        eyebrow="Service History"
        title="Workshop visits & services"
        description="Record every service with cost, workshop and invoice. Your vehicle's last-service date and odometer update automatically."
      />
      {vehicles.length === 0 ? (
        <EmptyState icon="car" title="Add a vehicle first" action={<ButtonLink href="/garage/new">Add vehicle</ButtonLink>} />
      ) : (
        <div className="grid gap-8 xl:grid-cols-[1.3fr_1fr]">
          <section>
            <div className="mb-4 flex flex-wrap gap-2">
              <Link
                href="/service-history"
                className={cn("rounded-full border px-3 py-1.5 text-xs", !filter ? "border-white bg-white text-black" : "border-white/15 text-white/70")}
              >
                All vehicles
              </Link>
              {vehicles.map((v) => (
                <Link
                  key={v.id}
                  href={`/service-history?vehicle=${v.id}`}
                  className={cn("rounded-full border px-3 py-1.5 text-xs", filter === v.id ? "border-white bg-white text-black" : "border-white/15 text-white/70")}
                >
                  {v.nickname ?? `${v.make} ${v.model}`}
                </Link>
              ))}
            </div>
            {Object.keys(totals).length > 0 && (
              <p className="mb-4 text-sm text-white/60">
                Total recorded spend: {Object.entries(totals).map(([c, t]) => formatMoney(t, c)).join(" + ")}
              </p>
            )}
            {records.length === 0 ? (
              <EmptyState icon="receipt" title="No service records yet" description="Add your first service using the form." />
            ) : (
              <ol className="space-y-3">
                {records.map((r) => {
                  const v = byVehicle.get(r.vehicle_id);
                  return (
                    <li key={r.id}>
                      <Card>
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="text-xs text-white/45">
                              {formatDate(r.service_date)} · {v ? `${v.make} ${v.model}` : ""}
                            </p>
                            <h3 className="font-medium">{labelOf(SERVICE_TYPES, r.service_type)}</h3>
                          </div>
                          <p className="text-lg font-semibold">{formatMoney(r.cost, r.currency)}</p>
                        </div>
                        {r.items.length > 0 && <p className="mt-2 text-sm text-white/75">{r.items.join(" · ")}</p>}
                        {r.description && <p className="mt-2 text-sm text-white/60">{r.description}</p>}
                        <p className="mt-3 text-xs text-white/45">
                          {formatKm(r.odometer_km)}
                          {r.workshop_name ? ` · ${r.workshop_name}` : ""}
                          {r.workshop_address ? `, ${r.workshop_address}` : ""}
                        </p>
                        <div className="mt-4 flex flex-wrap items-center gap-2">
                          {r.invoice_path && invoices[r.invoice_path] && (
                            <a href={invoices[r.invoice_path]} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm underline-offset-4 hover:underline">
                              <Icon name="file" className="h-4 w-4" /> View invoice
                            </a>
                          )}
                          <form action={deleteServiceRecord} className="ml-auto">
                            <input type="hidden" name="id" value={r.id} />
                            <ConfirmSubmit label="Delete" title="Delete this service record?" description="The record and its invoice file will be permanently deleted." />
                          </form>
                        </div>
                      </Card>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
          <section>
            <SectionTitle>Add service record</SectionTitle>
            <Card>
              <ServiceForm action={createServiceRecord} vehicles={vehicles} defaultVehicleId={filter || defaultId} />
            </Card>
          </section>
        </div>
      )}
    </>
  );
}
