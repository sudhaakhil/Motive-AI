import { requireUser } from "@/lib/auth";
import { getVehiclesWithDefault } from "@/lib/data";
import { REPAIR_CATEGORIES } from "@/lib/constants";
import { PageHeader } from "@/components/ui";
import { RepairFinder } from "@/components/repair-finder";

export const metadata = { title: "Repair Finder" };

export default async function RepairFinderPage({ searchParams }: PageProps<"/repair-finder">) {
  const sp = await searchParams;
  const { user, supabase } = await requireUser();
  const { vehicles, defaultId } = await getVehiclesWithDefault(supabase, user.id);
  const active = vehicles.find((v) => v.id === defaultId) ?? null;
  const requested = typeof sp.category === "string" ? sp.category : "all";
  const category = REPAIR_CATEGORIES.some((c) => c.value === requested) ? requested : "all";
  const provider = process.env.PLACES_PROVIDER === "google" && process.env.GOOGLE_PLACES_API_KEY ? "Google Places" : "OpenStreetMap";

  return (
    <>
      <PageHeader
        eyebrow="Maps & Repair Finder"
        title="Find repair services nearby"
        description={`Real places from ${provider}. “Service listed” means the provider's data lists that specialty; it is not a confirmation that the shop can repair your ${active ? `${active.make} ${active.model}` : "car"}.`}
      />
      <RepairFinder initialCategory={category} vehicleMake={active?.make ?? null} />
    </>
  );
}
