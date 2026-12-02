import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getActiveVehicleId, getVehicles } from "@/lib/data";
import { signedUrls } from "@/lib/storage";
import { labelOf, FUEL_TYPES, TRANSMISSIONS } from "@/lib/constants";
import { Badge, ButtonLink, EmptyState, formatKm, PageHeader } from "@/components/ui";
import { Icon } from "@/components/icons";
import { SubmitButton } from "@/components/form-bits";
import { setActiveVehicle } from "./actions";

export const metadata = { title: "My Garage" };

export default async function GaragePage() {
  const { user, supabase } = await requireUser();
  const [vehicles, activeId] = await Promise.all([getVehicles(supabase), getActiveVehicleId(supabase, user.id)]);
  const photos = await signedUrls(supabase, vehicles.map((v) => v.image_path ?? "").filter(Boolean));

  return (
    <>
      <PageHeader
        eyebrow="My Garage"
        title="Your vehicles"
        description="Add, edit and choose the active vehicle used by the scanner and assistant."
        actions={
          <ButtonLink href="/garage/new">
            <Icon name="plus" className="h-4 w-4" /> Add vehicle
          </ButtonLink>
        }
      />
      {vehicles.length === 0 ? (
        <EmptyState
          icon="car"
          title="No vehicles yet"
          description="Add your first car to unlock damage scans, personalised AI help and maintenance tracking."
          action={<ButtonLink href="/garage/new">Add your first vehicle</ButtonLink>}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {vehicles.map((v) => {
            const photo = v.image_path ? photos[v.image_path] : null;
            const active = v.id === activeId;
            return (
              <article key={v.id} className="group overflow-hidden rounded-2xl border border-white/12 transition-colors hover:border-white/40">
                <Link href={`/garage/${v.id}`} className="block">
                  <div className="flex aspect-[16/9] items-center justify-center bg-white/[0.03]">
                    {photo ? (
                      // eslint-disable-next-line @next/next/no-img-element -- signed private URL
                      <img src={photo} alt={`${v.make} ${v.model}`} className="h-full w-full object-cover grayscale" />
                    ) : (
                      <Icon name="car" className="h-12 w-12 text-white/20" />
                    )}
                  </div>
                  <div className="p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs text-white/45">{v.year}</p>
                        <h2 className="text-lg font-medium">
                          {v.make} {v.model}
                        </h2>
                        {v.nickname && <p className="text-sm text-white/55">{v.nickname}</p>}
                      </div>
                      {active && <Badge tone="solid">Active</Badge>}
                    </div>
                    <p className="mt-3 text-xs text-white/50">
                      {labelOf(FUEL_TYPES, v.fuel_type)} · {labelOf(TRANSMISSIONS, v.transmission)} · {formatKm(v.odometer_km)}
                    </p>
                  </div>
                </Link>
                {!active && (
                  <form action={setActiveVehicle} className="px-5 pb-5">
                    <input type="hidden" name="id" value={v.id} />
                    <SubmitButton variant="secondary" pendingText="Setting…">
                      Set as active
                    </SubmitButton>
                  </form>
                )}
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
