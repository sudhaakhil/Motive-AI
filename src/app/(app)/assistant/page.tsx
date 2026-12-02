import { requireUser } from "@/lib/auth";
import { getVehiclesWithDefault } from "@/lib/data";
import { aiStatus } from "@/lib/ai/provider";
import { Alert, PageHeader } from "@/components/ui";
import { Chat } from "@/components/chat";
import { ConversationList } from "./conversation-list";

export const metadata = { title: "AI Assistant" };

export default async function AssistantPage({ searchParams }: PageProps<"/assistant">) {
  const sp = await searchParams;
  const { user, supabase } = await requireUser();
  const { vehicles, defaultId } = await getVehiclesWithDefault(supabase, user.id);
  const preselect = typeof sp.vehicle === "string" && vehicles.some((v) => v.id === sp.vehicle) ? sp.vehicle : defaultId;
  const ai = aiStatus();

  return (
    <>
      <PageHeader
        eyebrow="Personal AI Assistant"
        title="Ask about your car"
        description="Personalised to your vehicle and history. Plausible causes, not definitive diagnoses — and safety always comes first."
      />
      {!ai.configured && (
        <div className="mb-6">
          <Alert tone="warning" title="AI provider not configured">
            Add an AI key in .env.local (see README) to chat with the assistant.
          </Alert>
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <aside className="order-2 lg:order-1">
          <ConversationList supabase={supabase} />
        </aside>
        <div className="order-1 lg:order-2">
          <Chat conversationId={null} initialMessages={[]} vehicles={vehicles} defaultVehicleId={preselect} />
        </div>
      </div>
    </>
  );
}
