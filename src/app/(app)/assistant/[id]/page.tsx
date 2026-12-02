import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { isUuid } from "@/lib/data";
import { PageHeader } from "@/components/ui";
import { Chat, type ChatMessage } from "@/components/chat";
import { ConfirmSubmit } from "@/components/form-bits";
import { Icon } from "@/components/icons";
import { ConversationList } from "../conversation-list";
import { deleteConversation } from "../actions";

export const metadata = { title: "Conversation" };

export default async function ConversationPage({ params }: PageProps<"/assistant/[id]">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { supabase } = await requireUser();
  const { data: conv } = await supabase
    .from("ai_conversations")
    .select("id, title, vehicle_id, vehicles(make, model, year, nickname)")
    .eq("id", id)
    .maybeSingle();
  if (!conv) notFound();

  const { data: msgs } = await supabase
    .from("ai_messages")
    .select("id, role, content, safety_flag")
    .eq("conversation_id", id)
    .order("created_at", { ascending: true })
    .limit(200);

  const v = conv.vehicles as unknown as { make: string; model: string; year: number; nickname: string | null } | null;
  const messages: ChatMessage[] = (msgs ?? []).map((m) => ({
    id: m.id,
    role: m.role as "user" | "assistant",
    content: m.content,
    safety: m.safety_flag,
  }));

  return (
    <>
      <PageHeader
        eyebrow="Personal AI Assistant"
        title={conv.title}
        actions={
          <form action={deleteConversation}>
            <input type="hidden" name="id" value={conv.id} />
            <ConfirmSubmit
              label={
                <>
                  <Icon name="trash" className="h-4 w-4" /> Delete
                </>
              }
              title="Delete this conversation?"
              description="All messages in this conversation will be permanently deleted."
            />
          </form>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <aside className="order-2 lg:order-1">
          <ConversationList supabase={supabase} activeId={conv.id} />
        </aside>
        <div className="order-1 lg:order-2">
          <Chat
            key={conv.id}
            conversationId={conv.id}
            initialMessages={messages}
            vehicles={[]}
            defaultVehicleId={conv.vehicle_id}
            lockedVehicleLabel={v ? `${v.year} ${v.make} ${v.model}` : null}
          />
        </div>
      </div>
    </>
  );
}
