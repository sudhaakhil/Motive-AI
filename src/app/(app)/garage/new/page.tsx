import { requireUser } from "@/lib/auth";
import { Card, PageHeader } from "@/components/ui";
import { VehicleForm } from "@/components/vehicle-form";
import { createVehicle } from "../actions";

export const metadata = { title: "Add vehicle" };

export default async function NewVehiclePage() {
  await requireUser();
  return (
    <>
      <PageHeader
        eyebrow="My Garage"
        title="Add a vehicle"
        description="Search your brand and model. If yours is missing, choose “Other” and type it exactly as on your registration certificate."
      />
      <Card>
        <VehicleForm action={createVehicle} submitLabel="Save vehicle" />
      </Card>
    </>
  );
}
