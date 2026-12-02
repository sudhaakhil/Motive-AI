import Link from "next/link";
import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { Icon } from "@/components/icons";
import { getOptionalUser } from "@/lib/auth";
import { signOut } from "@/app/actions/auth";

/**
 * Layout for every signed-in page.
 * The shell (navigation) is static; anything that reads the session streams in
 * behind <Suspense>, as required by Next.js Cache Components.
 */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <AppShell
      topRight={
        <Suspense fallback={<div className="skeleton h-9 w-28" />}>
          <TopBarUser />
        </Suspense>
      }
    >
      {children}
    </AppShell>
  );
}

async function TopBarUser() {
  // Shares the per-request verified session with the page (no extra auth round trip).
  const session = await getOptionalUser();
  if (!session) return null;
  const { user, supabase } = session;
  const { count } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .is("read_at", null);

  return (
    <>
      <Link
        href="/notifications"
        className="relative rounded-full p-2.5 text-white/70 hover:bg-white/5 hover:text-white"
        aria-label={`Notifications${count ? `, ${count} unread` : ""}`}
      >
        <Icon name="bell" />
        {!!count && (
          <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-white px-1 text-[10px] font-semibold text-black">
            {count > 9 ? "9+" : count}
          </span>
        )}
      </Link>
      <span className="hidden max-w-[180px] truncate text-xs text-white/45 md:block">{user.email}</span>
      <form action={signOut}>
        <button
          type="submit"
          className="rounded-full p-2.5 text-white/70 hover:bg-white/5 hover:text-white"
          aria-label="Sign out"
          title="Sign out"
        >
          <Icon name="logout" />
        </button>
      </form>
    </>
  );
}
