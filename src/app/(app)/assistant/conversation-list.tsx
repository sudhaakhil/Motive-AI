import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cn, formatDate } from "@/components/ui";
import { Icon } from "@/components/icons";

export async function ConversationList({ supabase, activeId }: { supabase: SupabaseClient; activeId?: string }) {
  const { data } = await supabase
    .from("ai_conversations")
    .select("id, title, updated_at, vehicles(make, model)")
    .order("updated_at", { ascending: false })
    .limit(30);

  return (
    <nav aria-label="Saved conversations" className="space-y-1">
      <Link
        href="/assistant"
        className={cn(
          "flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm",
          !activeId ? "bg-white text-black" : "border border-white/12 text-white/80 hover:border-white/40"
        )}
      >
        <Icon name="plus" className="h-4 w-4" /> New conversation
      </Link>
      {(data ?? []).length === 0 && <p className="px-3 py-2 text-xs text-white/40">No saved conversations yet.</p>}
      {(data ?? []).map((c) => {
        const v = c.vehicles as unknown as { make: string; model: string } | null;
        return (
          <Link
            key={c.id}
            href={`/assistant/${c.id}`}
            aria-current={c.id === activeId ? "page" : undefined}
            className={cn(
              "block rounded-xl px-3 py-2.5 text-sm",
              c.id === activeId ? "bg-white/10 text-white" : "text-white/65 hover:bg-white/5 hover:text-white"
            )}
          >
            <span className="line-clamp-1">{c.title}</span>
            <span className="text-[11px] text-white/40">
              {v ? `${v.make} ${v.model} · ` : ""}
              {formatDate(c.updated_at)}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
