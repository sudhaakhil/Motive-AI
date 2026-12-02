import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getVehicle } from "@/lib/data";
import { Card, PageHeader } from "@/components/ui";
import { VehicleForm } from "@/components/vehicle-form";
import { updateVehicle } from "../../actions";

export const metadata = { title: "Edit vehicle" };

export default async function EditVehiclePage({ params }: PageProps<"/garage/[id]/edit">) {
  const { id } = await params;
  const { supabase } = await requireUser();
  const vehicle = await getVehicle(supabase, id);
  if (!vehicle) notFound();
  return (
    <>
      <PageHeader eyebrow="My Garage" title={`Edit ${vehicle.make} ${vehicle.model}`} />
      <Card>
        <VehicleForm action={updateVehicle.bind(null, vehicle.id)} vehicle={vehicle} submitLabel="Save changes" />
      </Card>
    </>
  );
}
