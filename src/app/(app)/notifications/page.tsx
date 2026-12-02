import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { generateReminders } from "@/lib/notifications";
import type { NotificationRow } from "@/lib/types";
import { Badge, Card, EmptyState, formatDate, PageHeader, cn } from "@/components/ui";
import { SubmitButton } from "@/components/form-bits";
import { Icon } from "@/components/icons";
import { deleteNotification, markAllRead, markRead, refreshReminders } from "./actions";

export const metadata = { title: "Notifications" };

const TYPE_LABEL: Record<string, string> = {
  maintenance_upcoming: "Upcoming maintenance",
  maintenance_overdue: "Overdue maintenance",
  repair_unresolved: "Unresolved issue",
  service_followup: "Service follow-up",
  system: "System",
};

export default async function NotificationsPage() {
  const { user, supabase } = await requireUser();
  // Make sure reminders are current even if the daily cron has not run (e.g. local development)
  await generateReminders(supabase, user.id);
  const { data } = await supabase
    .from("notifications")
    .select("id, type, title, body, link, read_at, created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  const items = (data ?? []) as NotificationRow[];
  const unread = items.filter((n) => !n.read_at).length;

  return (
    <>
      <PageHeader
        eyebrow="Notification Center"
        title="Notifications"
        description="In-app reminders generated from your maintenance intervals, open repair cases and recent services. Email and push delivery are not enabled in this version."
        actions={
          <>
            <form action={refreshReminders}>
              <SubmitButton variant="secondary" pendingText="Checking…">
                Check now
              </SubmitButton>
            </form>
            {unread > 0 && (
              <form action={markAllRead}>
                <SubmitButton variant="secondary" pendingText="Updating…">
                  Mark all read
                </SubmitButton>
              </form>
            )}
          </>
        }
      />
      {items.length === 0 ? (
        <EmptyState
          icon="bell"
          title="You're all caught up"
          description="Add maintenance intervals to receive reminders when items become due."
        />
      ) : (
        <ul className="space-y-2">
          {items.map((n) => (
            <li key={n.id}>
              <Card className={cn("flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between", !n.read_at && "border-white/40")}>
                <div className="flex min-w-0 gap-3">
                  <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", n.read_at ? "bg-white/15" : "bg-white")} aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={n.type === "maintenance_overdue" ? "solid" : "muted"}>{TYPE_LABEL[n.type] ?? n.type}</Badge>
                      <span className="text-xs text-white/40">{formatDate(n.created_at)}</span>
                      {!n.read_at && <span className="sr-only">Unread</span>}
                    </div>
                    <p className="mt-2 font-medium">{n.title}</p>
                    {n.body && <p className="mt-1 text-sm text-white/60">{n.body}</p>}
                    {n.link && (
                      <Link href={n.link} className="mt-2 inline-flex items-center gap-1 text-sm underline-offset-4 hover:underline">
                        Open <Icon name="arrow" className="h-3.5 w-3.5" />
                      </Link>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 gap-2">
                  {!n.read_at && (
                    <form action={markRead}>
                      <input type="hidden" name="id" value={n.id} />
                      <SubmitButton variant="ghost" pendingText="…">
                        Mark read
                      </SubmitButton>
                    </form>
                  )}
                  <form action={deleteNotification}>
                    <input type="hidden" name="id" value={n.id} />
                    <SubmitButton variant="ghost" pendingText="…">
                      Dismiss
                    </SubmitButton>
                  </form>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
